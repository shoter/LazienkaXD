<#
.SYNOPSIS
    Deploys the hosted version of LazienkaXD to a server over SSH and (re)starts it with Docker Compose.

.DESCRIPTION
    Packs what the Docker build needs (Dockerfile, compose.yaml, the page, server/), uploads it to -RemoteDirectory, replaces the
    previous files there and runs `docker compose up -d`. The same command installs and updates: the certificate lives in the
    `lazienkaxd_lazienkaxd-data` Docker volume, not in -RemoteDirectory, so browsers that trust it keep doing so. The game
    listens on -WebPort for the page and -GamePort for the game, HTTPS only, with a self-signed certificate for -HostName
    (LXD_PORT, LXD_GAME_PORT and LXD_HOST_NAMES in
    -RemoteDirectory/.env; other .env lines are kept, see .env.example). Other containers on the server are not touched.
    The server must already have Docker with the compose plugin, and -User must be allowed to use it and to write to -RemoteDirectory.

    Where to: -HostName, -Port and -User, or the same as host, port and user in tools/deploy.local.json. Copy
    tools/deploy.example.json for that; git ignores the local file. The SSH password does not belong in there.
    adminPassword in that file is what players type in the menu to become admin (LXD_ADMIN_PASSWORD); without it, the one in
    the .env of the server stays.

    The SSH password is asked once and kept in Windows Credential Manager for -RememberDays days; after that, or when the
    server rejects it, it is asked again. -ForgetPassword removes it. Where nobody can type, put it in the environment
    variable LXD_SSH_PASSWORD; then it is not stored.

.EXAMPLE
    ./tools/Deploy.ps1

.EXAMPLE
    ./tools/Deploy.ps1 -HostName game.example.org -Port 22 -User deploy

.EXAMPLE
    ./tools/Deploy.ps1 -ForgetPassword   # forget the stored password and exit
#>
param(
    [string] $HostName,
    [int] $Port,
    [string] $User,
    [string] $RemoteDirectory = "/opt/LazienkaXD",
    # Ports that the page and the game are published on, HTTPS only (the container listens on 8443 and 8444).
    [ValidateRange(1, 65535)] [int] $WebPort = 10000,
    [ValidateRange(1, 65535)] [int] $GamePort = 10001,
    [string] $ConfigFile = (Join-Path $PSScriptRoot "deploy.local.json"),
    # More options for ssh and scp, each as it would follow -o.
    [string[]] $SshOption = @(),
    [int] $RememberDays = 7,
    [switch] $ForgetPassword
)

$ErrorActionPreference = "Stop"
if ($WebPort -eq $GamePort) { throw "-WebPort and -GamePort must differ." }
$repository = Split-Path $PSScriptRoot -Parent

if (Test-Path $ConfigFile) {
    $config = Get-Content -Raw $ConfigFile | ConvertFrom-Json
    if (-not $HostName) { $HostName = $config.host }
    if (-not $Port) { $Port = $config.port }
    if (-not $User) { $User = $config.user }
    $adminPassword = [string]$config.adminPassword
}
if (-not $Port) { $Port = 22 }
if (-not $HostName -or -not $User) { throw "Where to? Copy tools/deploy.example.json to tools/deploy.local.json and fill it in, or pass -HostName and -User." }
# These end up in commands on the server, so nothing but plain names is accepted.
if ($HostName -notmatch '^[A-Za-z0-9][A-Za-z0-9.-]*$') { throw "Not a host name or IPv4 address: $HostName" }
if ($User -notmatch '^[A-Za-z_][A-Za-z0-9_-]*$') { throw "Not a user name: $User" }
if ($RemoteDirectory -notmatch '^(/[A-Za-z0-9_][A-Za-z0-9._-]*){2,}$') { throw "-RemoteDirectory must be a full path at least two levels deep, such as /opt/LazienkaXD." }
if ($adminPassword -and $adminPassword -notmatch '^[A-Za-z0-9_.-]{1,100}$') { throw "adminPassword may hold only letters, digits, and _ . -" }
$credentialTarget = "LazienkaXD deploy: $User@${HostName}:$Port"

#region Windows Credential Manager (generic credentials; the expiry date is kept in the comment)
if (-not ('LazienkaDeploy.CredentialStore' -as [type])) {
    Add-Type -Namespace LazienkaDeploy -Name CredentialStore -MemberDefinition @'
[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
private struct Credential
{
    public uint Flags;
    public uint Type;
    public string TargetName;
    public string Comment;
    public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten;
    public uint CredentialBlobSize;
    public IntPtr CredentialBlob;
    public uint Persist;
    public uint AttributeCount;
    public IntPtr Attributes;
    public string TargetAlias;
    public string UserName;
}

private const uint Generic = 1;
private const uint PersistLocalMachine = 2;

[DllImport("advapi32.dll", EntryPoint = "CredWriteW", CharSet = CharSet.Unicode, SetLastError = true)]
private static extern bool CredWrite(ref Credential credential, uint flags);

[DllImport("advapi32.dll", EntryPoint = "CredReadW", CharSet = CharSet.Unicode, SetLastError = true)]
private static extern bool CredRead(string target, uint type, uint flags, out IntPtr credential);

[DllImport("advapi32.dll", EntryPoint = "CredDeleteW", CharSet = CharSet.Unicode, SetLastError = true)]
private static extern bool CredDelete(string target, uint type, uint flags);

[DllImport("advapi32.dll")]
private static extern void CredFree(IntPtr buffer);

public static void Save(string target, string userName, string password, string comment)
{
    var blob = System.Text.Encoding.Unicode.GetBytes(password);
    var credential = new Credential
    {
        Type = Generic,
        TargetName = target,
        UserName = userName,
        Comment = comment,
        Persist = PersistLocalMachine,
        CredentialBlobSize = (uint)blob.Length,
        CredentialBlob = Marshal.AllocHGlobal(blob.Length),
    };
    try
    {
        Marshal.Copy(blob, 0, credential.CredentialBlob, blob.Length);
        if (!CredWrite(ref credential, 0)) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
    }
    finally
    {
        Marshal.FreeHGlobal(credential.CredentialBlob);
    }
}

/// <returns>{ password, comment }, or null when there is no such credential.</returns>
public static string[] Load(string target)
{
    IntPtr buffer;
    if (!CredRead(target, Generic, 0, out buffer)) return null;
    try
    {
        var credential = Marshal.PtrToStructure<Credential>(buffer);
        var password = Marshal.PtrToStringUni(credential.CredentialBlob, (int)credential.CredentialBlobSize / 2);
        return new[] { password, credential.Comment ?? "" };
    }
    finally
    {
        CredFree(buffer);
    }
}

public static void Remove(string target) => CredDelete(target, Generic, 0);
'@
}

function Get-StoredPassword {
    $stored = [LazienkaDeploy.CredentialStore]::Load($credentialTarget)
    if ($null -eq $stored) { return $null }

    $expires = [DateTimeOffset]::MinValue
    if ($stored[1] -match '^expires (.+)$' -and [DateTimeOffset]::TryParse($Matches[1], [ref] $expires) -and $expires -gt [DateTimeOffset]::UtcNow) {
        Write-Host "Using the stored password for $User@$HostName (until $($expires.ToLocalTime().ToString('yyyy-MM-dd HH:mm')))."
        return $stored[0]
    }

    [LazienkaDeploy.CredentialStore]::Remove($credentialTarget)
    Write-Host "The stored password for $User@$HostName has expired."
    return $null
}

function Save-Password([string] $password) {
    $expires = [DateTimeOffset]::UtcNow.AddDays($RememberDays)
    [LazienkaDeploy.CredentialStore]::Save($credentialTarget, $User, $password, "expires $($expires.ToString('o'))")
    Write-Host "Password stored in Windows Credential Manager ('$credentialTarget') until $($expires.ToLocalTime().ToString('yyyy-MM-dd HH:mm'))."
}

function Read-Password {
    $secure = Read-Host -AsSecureString "Password for $User@${HostName}:$Port"
    return [System.Net.NetworkCredential]::new("", $secure).Password
}
#endregion

if ($ForgetPassword) {
    [LazienkaDeploy.CredentialStore]::Remove($credentialTarget)
    Write-Host "Forgot the password for $User@${HostName}:$Port."
    return
}

#region SSH with a password: OpenSSH asks the SSH_ASKPASS program, which prints the password from our environment
$askPass = Join-Path ([IO.Path]::GetTempPath()) "lazienkaxd-askpass-$PID.cmd"
$pwsh = (Get-Process -Id $PID).Path
"@`"$pwsh`" -NoLogo -NoProfile -NonInteractive -Command `"[Console]::Out.Write(`$env:LXD_ASKPASS_ANSWER)`"" |
    Set-Content -Encoding ascii $askPass

$sshOptions = @(
    "-o", "StrictHostKeyChecking=accept-new", # Trust the host key on first use; refuse if it changes later.
    "-o", "PreferredAuthentications=password,keyboard-interactive",
    "-o", "NumberOfPasswordPrompts=1",
    "-o", "ConnectTimeout=15"
) + @($SshOption | ForEach-Object { "-o"; $_ })
$target = "$User@$HostName"

function Invoke-Ssh([string] $script) {
    # Sent base64-encoded on the command line: piping it would make PowerShell end the last line with CRLF.
    $encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($script -replace "`r`n", "`n") + "`n"))
    ssh -p $Port @sshOptions $target "echo $encoded | base64 -d | bash" | Out-Host # Shown, not returned: we return the exit code.
    return $LASTEXITCODE
}
#endregion

$package = Join-Path ([IO.Path]::GetTempPath()) "lazienkaxd-deploy-$PID.tgz"
try {
    $env:SSH_ASKPASS = $askPass
    $env:SSH_ASKPASS_REQUIRE = "force"

    # 1. Sign in: the stored password if it is still valid, else ask (again once if the server rejects a stored one).
    $given = $env:LXD_SSH_PASSWORD
    $password = $given ? $given : (Get-StoredPassword)
    $fromStore = -not $given -and $null -ne $password
    while ($true) {
        if ($null -eq $password) { $password = Read-Password }
        $env:LXD_ASKPASS_ANSWER = $password

        Write-Host "Connecting to ${target}:$Port..."
        ssh -p $Port @sshOptions $target "true"
        if ($LASTEXITCODE -eq 0) { break }

        if ($fromStore) {
            [LazienkaDeploy.CredentialStore]::Remove($credentialTarget)
            Write-Warning "The stored password did not work; it was removed."
            $password = $null
            $fromStore = $false
            continue
        }

        throw "Could not sign in to ${target}:$Port (ssh exit code $LASTEXITCODE)."
    }

    if (-not $fromStore -and -not $given) { Save-Password $password }

    # 2. Pack what the image build needs (see Dockerfile), and nothing else.
    Write-Host "Packing $repository..."
    $tar = Join-Path $env:SystemRoot "System32\tar.exe" # not the one of Git, which takes C: for the name of a host
    & $tar -czf $package -C $repository --exclude "node_modules" --exclude "server/data" `
        Dockerfile .dockerignore compose.yaml .env.example index.html css js vendor server
    if ($LASTEXITCODE -ne 0) { throw "tar failed." }
    Write-Host ("Package: {0:N1} MB" -f ((Get-Item $package).Length / 1MB))

    # 3. Upload, replace the previous files (keeping .env), build while the old version still runs, then restart.
    $remotePackage = "/tmp/lazienkaxd-deploy-$PID.tgz"
    scp -q -P $Port @sshOptions $package "${target}:$remotePackage"
    if ($LASTEXITCODE -ne 0) { throw "Uploading the package failed." }

    $setAdmin = if ($adminPassword) { "sed -i '/^LXD_ADMIN_PASSWORD=/d' .env; echo 'LXD_ADMIN_PASSWORD=$adminPassword' >> .env" } else { ":" }
    $deploy = @"
set -euo pipefail
trap 'rm -f "$remotePackage"' EXIT
docker compose version >/dev/null || { echo 'Docker with the compose plugin is needed on the server.' >&2; exit 1; }
mkdir -p '$RemoteDirectory'
cd '$RemoteDirectory'
# Files are replaced only where this script has put some before, or where there are none yet.
if [ -n "`$(find . -mindepth 1 -maxdepth 1 ! -name .env)" ] && ! grep -qs '^name: lazienkaxd' compose.yaml; then echo '$RemoteDirectory holds something else. Nothing was changed.' >&2; exit 1; fi
find . -mindepth 1 -maxdepth 1 ! -name .env -exec rm -rf {} +
tar -xzf '$remotePackage' -C '$RemoteDirectory' --no-same-owner
touch .env
chmod 600 .env
[ -z "`$(tail -c1 .env)" ] || echo >> .env
sed -i -e '/^LXD_PORT=/d' -e '/^LXD_GAME_PORT=/d' .env
echo 'LXD_PORT=$WebPort' >> .env
echo 'LXD_GAME_PORT=$GamePort' >> .env
$setAdmin
names=`$(sed -n 's/^LXD_HOST_NAMES=//p' .env | tail -1)
case ",`$names," in *',$HostName,'*) ;; *) sed -i '/^LXD_HOST_NAMES=/d' .env; echo "LXD_HOST_NAMES=`${names:+`$names,}$HostName" >> .env ;; esac
image=`$(docker compose config --images)
old=`$(docker image inspect -f '{{.Id}}' "`$image" 2>/dev/null || true)
docker compose build --pull </dev/null
docker compose up -d --force-recreate --remove-orphans --wait --wait-timeout 120 </dev/null || { docker compose logs --tail 30; exit 1; }
# The image before this one, and only that one.
if [ -n "`$old" ] && [ "`$old" != "`$(docker image inspect -f '{{.Id}}' "`$image")" ]; then docker image rm "`$old" >/dev/null 2>&1 || true; fi
docker compose ps
"@
    Write-Host "Building and starting on $HostName (the first build downloads the Node image)..."
    if ((Invoke-Ssh $deploy) -ne 0) { throw "Deploying on the server failed." }

    Write-Host "Deployed. LazienkaXD is at https://${HostName}:$WebPort, the game itself on port $GamePort (self-signed certificate; plain HTTP is refused). Both ports must be open in the firewall."
}
finally {
    Remove-Item Env:LXD_ASKPASS_ANSWER, Env:SSH_ASKPASS, Env:SSH_ASKPASS_REQUIRE -ErrorAction SilentlyContinue
    Remove-Item $askPass, $package -ErrorAction SilentlyContinue
}
