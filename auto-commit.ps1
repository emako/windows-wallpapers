# Commit current directory once, then push and exit
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$sparks = @(
  'a quiet spark',
  'ink still warm',
  'caught mid-thought',
  'pages whispering',
  'one more fragment',
  'moonlit margin',
  'brief luminescence',
  'notes in motion',
  'soft revision',
  'another hirameki'
)

git add -A
$status = git status --porcelain
if ($status) {
  $spark = $sparks | Get-Random
  $when = Get-Date -Format 'HH:mm'
  $msg = "$spark at $when"
  & git @('commit', '-m', $msg)
  Write-Host $msg
} else {
  Write-Host "Nothing to commit"
}

git push
