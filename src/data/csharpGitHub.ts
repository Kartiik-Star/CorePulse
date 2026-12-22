import type { CSharpProjectFile } from '../types';

export const CSHARP_GITHUB_FILES: CSharpProjectFile[] = [
  {
    path: '.gitignore',
    folder: 'Root',
    name: '.gitignore',
    language: 'text',
    description: 'Prevents uploading build output (bin/obj), Visual Studio cache, local settings.json, and PawnIO installer binaries.',
    content: `# Build results
[Bb]in/
[Oo]bj/
[Oo]ut/
publish/
*.zip

# Visual Studio / Rider / VS Code
.vs/
.vscode/
.idea/
*.user
*.suo
*.userosscache
*.sln.docstates
*.cache

# NuGet packages
*.nupkg
*.snupkg
packages/
project.lock.json
project.fragment.lock.json

# Portable runtime files (generated or dropped in locally)
settings.json
PawnIO_setup.exe

# Windows / macOS junk
Thumbs.db
Desktop.ini
.DS_Store
`,
  },
  {
    path: 'LICENSE',
    folder: 'Root',
    name: 'LICENSE',
    language: 'text',
    description: 'MIT open-source license for CorePulse (Copyright (c) 2026 Kartiik).',
    content: `MIT License

Copyright (c) 2026 Kartiik

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`,
  },
  {
    path: 'PRIVACY.md',
    folder: 'Root',
    name: 'PRIVACY.md',
    language: 'markdown',
    description: 'Privacy policy stating zero data collection, creator note, and GitHub star support for SignPath code signing.',
    content: `# Privacy Policy — CorePulse & CorePulse Skins

**Effective Date:** December 2026
**Author:** Kartiik (srikartiikrrandhesh@gmail.com)
**License:** MIT (Copyright (c) 2026 Kartiik)

## Short Version

**I do not collect any data.**
No analytics. No telemetry. No crash uploads. No tracking cookies. No ads. No accounts.

## Who Built This?

I am just a tech lover who builds free, open-source software to make people's lives easier. CorePulse, the CorePulse Web Demo, and CorePulse Skins are completely free forever.

## What Happens to Your Data?

- **Local only:** All sensor readings, benchmark scores, preferences (\`settings.json\`), custom skins, and PDF reports stay **100% locally on your own device**.
- **No background tracking:** No Google Analytics, crash reporters, ads, or marketing SDKs.
- **Support CorePulse:** If CorePulse helps you, please share it and give it a Star on GitHub (https://github.com/Kartiik-Star/CorePulse). Stars and real users help CorePulse qualify for free SignPath Foundation code signing and keep improving for everyone.
`,
  },
  {
    path: '.github/workflows/build.yml',
    folder: '.github/workflows',
    name: 'build.yml',
    language: 'yaml',
    description: 'GitHub Actions workflow that automatically builds the portable x64 .exe zip on Windows and publishes Releases for v* tags.',
    content: `name: Build CorePulse (Windows x64)

on:
  push:
    branches: [ main, master ]
    tags: [ 'v*' ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build:
    runs-on: windows-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup .NET SDK
        uses: actions/setup-dotnet@v4
        with:
          dotnet-version: '8.0.x'

      - name: Restore NuGet packages
        run: dotnet restore

      - name: Build Release (x64 net472)
        run: dotnet build -c Release -p:Platform=x64 --no-restore

      - name: Package portable folder
        shell: pwsh
        run: |
          $exe = Get-ChildItem -Path "bin\\x64\\Release\\net472" -Filter "CorePulse.exe" -Recurse | Select-Object -First 1
          if (-not $exe) {
            throw "CorePulse.exe was not found under bin\\x64\\Release\\net472"
          }
          Compress-Archive -Path "$($exe.DirectoryName)\\*" -DestinationPath "CorePulse-win-x64.zip" -Force

      - name: Upload portable build artifact
        uses: actions/upload-artifact@v4
        with:
          name: CorePulse-win-x64
          path: CorePulse-win-x64.zip

      - name: Attach zip to GitHub Release (on v* tag)
        if: startsWith(github.ref, 'refs/tags/v')
        uses: softprops/action-gh-release@v2
        with:
          files: CorePulse-win-x64.zip
`,
  },
];
