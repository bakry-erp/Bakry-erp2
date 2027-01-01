param(
    [string]$SourceRef = $env:BAKRY_SOURCE_REF
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

if ([string]::IsNullOrWhiteSpace($env:GITHUB_REPOSITORY)) {
    throw "GITHUB_REPOSITORY is not available."
}
if ([string]::IsNullOrWhiteSpace($SourceRef)) {
    throw "BAKRY_SOURCE_REF must be the exact branch or commit SHA to validate."
}
if ([string]::IsNullOrWhiteSpace($env:GITHUB_TOKEN)) {
    throw "GITHUB_TOKEN is required to download the private repository source archive."
}

$workspace = $env:GITHUB_WORKSPACE
if ([string]::IsNullOrWhiteSpace($workspace)) {
    throw "GITHUB_WORKSPACE is not available."
}
New-Item -ItemType Directory -Force -Path $workspace | Out-Null

$archive = Join-Path $env:RUNNER_TEMP ("bakry-source-" + [guid]::NewGuid().ToString("N") + ".tar.gz")
$headers = @{
    Authorization = "Bearer $env:GITHUB_TOKEN"
    Accept = "application/vnd.github+json"
    "X-GitHub-Api-Version" = "2022-11-28"
}
$uri = "https://api.github.com/repos/$($env:GITHUB_REPOSITORY)/tarball/$([uri]::EscapeDataString($SourceRef))"

try {
    Write-Host "Downloading GitHub source archive for $($env:GITHUB_REPOSITORY)@$SourceRef"
    Invoke-WebRequest -UseBasicParsing -MaximumRedirection 10 -Uri $uri -Headers $headers -OutFile $archive
    $archiveInfo = Get-Item -LiteralPath $archive
    if ($archiveInfo.Length -lt 1MB) {
        throw "GitHub source archive is unexpectedly small ($($archiveInfo.Length) bytes)."
    }

    Get-ChildItem -LiteralPath $workspace -Force | Remove-Item -Recurse -Force
    & tar.exe -xzf $archive -C $workspace --strip-components=1
    if ($LASTEXITCODE -ne 0) {
        throw "Unable to extract the GitHub source archive (tar exit code $LASTEXITCODE)."
    }

    $required = @("index.html", "release.json", "desktop/main.py", "database/sqlite/schema-migrations.json")
    foreach ($relative in $required) {
        if (-not (Test-Path -LiteralPath (Join-Path $workspace $relative) -PathType Leaf)) {
            throw "Downloaded archive is missing required source file: $relative"
        }
    }

    Set-Content -LiteralPath (Join-Path $workspace ".bakry-source-sha") -Value $SourceRef -NoNewline -Encoding ascii

    # Some existing packaging tools intentionally enumerate tracked files.
    # Build a disposable SHA-1 local index from the already-verified archive;
    # it is not connected to GitHub and does not alter the remote SHA-256 repo.
    Push-Location $workspace
    try {
        & git init --quiet
        if ($LASTEXITCODE -ne 0) { throw "Unable to initialize the disposable CI Git index." }
        & git add -A
        if ($LASTEXITCODE -ne 0) { throw "Unable to index the downloaded source archive." }
        & git -c user.name="Bakry ERP CI" -c user.email="ci@users.noreply.github.com" commit --quiet --allow-empty -m "CI source snapshot"
        if ($LASTEXITCODE -ne 0) { throw "Unable to create the disposable CI source snapshot." }
    } finally {
        Pop-Location
    }

    "BAKRY_SOURCE_SHA=$SourceRef" | Out-File -FilePath $env:GITHUB_ENV -Append -Encoding utf8
    Write-Host "Verified repository archive files for source commit: $SourceRef"
} finally {
    Remove-Item -LiteralPath $archive -Force -ErrorAction SilentlyContinue
}
