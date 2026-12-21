$ErrorActionPreference = "Stop"

npm i three@0.164 @fontsource/space-grotesk @fontsource/jetbrains-mono @fontsource/instrument-serif

New-Item -ItemType Directory -Force -Path "vendor/three", "assets/fonts" | Out-Null
Copy-Item "node_modules/three/build/three.module.js" "vendor/three/three.module.js" -Force
Copy-Item "node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-400-normal.woff2" "assets/fonts/" -Force
Copy-Item "node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-600-normal.woff2" "assets/fonts/" -Force
Copy-Item "node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2" "assets/fonts/" -Force
Copy-Item "node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2" "assets/fonts/" -Force
Copy-Item "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2" "assets/fonts/" -Force
Copy-Item "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2" "assets/fonts/" -Force

Write-Host "[fetch-vendor] Self-hosted Three.js r164 + latin woff2 fonts copied."
