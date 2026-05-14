Set-Location "c:\Users\Deepikaa\Downloads\ml1"
$root = Get-Location
$tmp = Join-Path $root.Path '..\ml1-git-temp'
if (-Not (Test-Path $tmp)) { New-Item -ItemType Directory -Path $tmp | Out-Null }
if (Test-Path .git) { Remove-Item .git -Recurse -Force }
Move-Item .\ai-object-detection\.git (Join-Path $tmp 'ai-object-detection-git')
Move-Item .\image_recognition\.git (Join-Path $tmp 'image_recognition-git')
git init
git config user.name 'Deepikaa'
git config user.email 'deepikaa@example.com'
git add .
git commit -m 'Initial commit'
git branch -M main
git remote add origin https://github.com/Dilipkumar01837/imagerecog-with-ml-and-genai.git
git push -u origin main
Move-Item (Join-Path $tmp 'ai-object-detection-git') .\ai-object-detection\.git
Move-Item (Join-Path $tmp 'image_recognition-git') .\image_recognition\.git
Remove-Item $tmp -Recurse -Force
