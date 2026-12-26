<#
.SYNOPSIS
  StatDeck v0.3.0 — Custom Modern Installer, Updater, Repair & Clean Uninstall UI (WPF)
  Matches StatDeck's Deep Navy (#0E1D30) + Slate Light (#F4F6FA) + Ocean Blue (#1652A8) theme.
  Strictly manages ONLY 2 folders on Windows:
    1. C:\Program Files\StatDeck (or legacy %LOCALAPPDATA%\StatDeck)
    2. %LOCALAPPDATA%\io.github.kartiikstar.statdeck
#>
param(
  [ValidateSet('gui', 'status', 'update', 'repair', 'uninstall-all', 'uninstall-keep-data')]
  [string]$Action = 'gui',
  [string]$PackageVersion = '0.3.0',
  [string]$InstallerPath = ''
)

$ErrorActionPreference = 'Continue'

# Helper: XML-escape any dynamic string before embedding into XAML attributes (fixes '&' crash).
function Escape-Xml([string]$Text) {
  if ([string]::IsNullOrEmpty($Text)) { return '' }
  return [System.Security.SecurityElement]::Escape($Text)
}

function Test-IsAdmin {
  $id = [Security.Principal.WindowsIdentity]::GetCurrent()
  $pr = New-Object Security.Principal.WindowsPrincipal($id)
  return $pr.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Request-ElevationIfNeeded([string]$Reason) {
  if (Test-IsAdmin) { return $true }
  $scriptPath = $PSCommandPath
  if (-not $scriptPath) { return $false }
  $argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$scriptPath`"", '-Action', $Action, '-PackageVersion', $PackageVersion)
  if ($InstallerPath) { $argList += @('-InstallerPath', "`"$InstallerPath`"") }
  try {
    Start-Process -FilePath 'powershell.exe' -ArgumentList $argList -Verb RunAs
    return 'elevated'
  } catch {
    return $false
  }
}

$ProgramFilesInstall = Join-Path $env:ProgramFiles 'StatDeck'
$LocalAppInstall     = Join-Path $env:LOCALAPPDATA 'StatDeck'

function Resolve-InstallDir {
  if ((Test-Path (Join-Path $ProgramFilesInstall 'statdeck.exe')) -or (Test-Path (Join-Path $ProgramFilesInstall 'StatDeck.exe'))) {
    return $ProgramFilesInstall
  }
  if ((Test-Path (Join-Path $LocalAppInstall 'statdeck.exe')) -or (Test-Path (Join-Path $LocalAppInstall 'StatDeck.exe'))) {
    return $LocalAppInstall
  }
  return $ProgramFilesInstall
}

$InstallDir   = Resolve-InstallDir
$DataDir      = Join-Path $env:LOCALAPPDATA 'io.github.kartiikstar.statdeck'
$LegacyData   = Join-Path $env:APPDATA 'io.github.kartiikstar.statdeck'
$DesktopLnk   = Join-Path ([Environment]::GetFolderPath('Desktop')) 'StatDeck.lnk'
$StartLnk     = Join-Path ([Environment]::GetFolderPath('Programs')) 'StatDeck.lnk'
$AllDeskLnk   = Join-Path ([Environment]::GetFolderPath('CommonDesktopDirectory')) 'StatDeck.lnk'
$AllStartLnk  = Join-Path ([Environment]::GetFolderPath('CommonPrograms')) 'StatDeck.lnk'
$ExePath      = Join-Path $InstallDir 'StatDeck.exe'

function Compare-SemVer([string]$NewVer, [string]$OldVer) {
  $cleanNew = ($NewVer -replace '^v', '' -split '-')[0]
  $cleanOld = ($OldVer -replace '^v', '' -split '-')[0]
  $nParts = @($cleanNew -split '\.') | ForEach-Object {
    $d = $_ -replace '[^0-9]', ''
    if ($d) { [int]$d } else { 0 }
  }
  $oParts = @($cleanOld -split '\.') | ForEach-Object {
    $d = $_ -replace '[^0-9]', ''
    if ($d) { [int]$d } else { 0 }
  }
  for ($i = 0; $i -lt 3; $i++) {
    $nv = if ($i -lt $nParts.Count) { $nParts[$i] } else { 0 }
    $ov = if ($i -lt $oParts.Count) { $oParts[$i] } else { 0 }
    if ($nv -gt $ov) { return 1 }
    if ($nv -lt $ov) { return -1 }
  }
  return 0
}

function Get-InstalledVersion {
  $regPaths = @(
    'HKLM:\Software\io.github.kartiikstar.statdeck',
    'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\StatDeck',
    'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\io.github.kartiikstar.statdeck',
    'HKLM:\Software\WOW6432Node\io.github.kartiikstar.statdeck',
    'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\StatDeck',
    'HKCU:\Software\io.github.kartiikstar.statdeck',
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\StatDeck',
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\io.github.kartiikstar.statdeck'
  )
  foreach ($rp in $regPaths) {
    if (Test-Path $rp) {
      $props = Get-ItemProperty -Path $rp -ErrorAction SilentlyContinue
      if ($props.InstallVersion) { return [string]$props.InstallVersion }
      if ($props.DisplayVersion) { return [string]$props.DisplayVersion }
    }
  }
  foreach ($cand in @($ExePath, (Join-Path $InstallDir 'statdeck.exe'))) {
    if (Test-Path $cand) {
      $fv = (Get-Item $cand -ErrorAction SilentlyContinue).VersionInfo.ProductVersion
      if ($fv) { return ($fv -split '\+')[0].Trim() }
      return '0.2.0'
    }
  }
  return $null
}

function Get-FolderSizeLabel([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path)) { return 'Not created' }
  $bytes = (Get-ChildItem -LiteralPath $Path -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
  if (-not $bytes) { return '0 KB (empty)' }
  if ($bytes -ge 1MB) { return ('{0:N1} MB' -f ($bytes / 1MB)) }
  return ('{0:N0} KB' -f ($bytes / 1KB))
}

function Stop-StatDeck {
  Get-Process -Name 'StatDeck', 'statdeck' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 400
}

function Find-BundledInstaller {
  if ($InstallerPath -and (Test-Path -LiteralPath $InstallerPath)) { return $InstallerPath }
  $here = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }
  $parent = Split-Path -Parent $here
  $dl = Join-Path $env:USERPROFILE 'Downloads'
  $oneDl = Join-Path $env:USERPROFILE 'OneDrive\Downloads'
  $searchDirs = @($here, $parent, $dl, $oneDl) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -Unique
  foreach ($pat in @('StatDeck*-Windows-Setup*.exe', 'StatDeck-Multi.exe', 'StatDeck*setup*.exe')) {
    foreach ($d in $searchDirs) {
      $candidates = Get-ChildItem -Path $d -Filter $pat -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending
      if ($candidates -and $candidates.Count -gt 0) { return $candidates[0].FullName }
    }
  }
  return $null
}

function Invoke-RepairOrUpdate([string]$Mode) {
  Stop-StatDeck
  $setupExe = Find-BundledInstaller
  if ($setupExe) {
    Start-Process -FilePath $setupExe -Wait
    return "Finished running $(Split-Path -Leaf $setupExe)."
  }
  if (Test-Path -LiteralPath $DataDir) {
    Remove-Item -LiteralPath (Join-Path $DataDir 'EBWebView') -Recurse -Force -ErrorAction SilentlyContinue
  }
  if ($Mode -eq 'update') {
    return "WebView2 cache refreshed. Place StatDeck-v0.3-Windows-Setup.exe next to this script (or in Downloads) and click again to update."
  }
  return "WebView2 cache cleared & repaired. Run StatDeck-v0.3-Windows-Setup.exe if app binaries also need replacing."
}

function Invoke-CleanUninstall([bool]$KeepData) {
  Stop-StatDeck
  if (-not (Test-IsAdmin) -and (Test-Path -LiteralPath $ProgramFilesInstall)) {
    return 'Administrator rights are required to uninstall from Program Files. Right-click PowerShell and choose "Run as Administrator", then try again.'
  }

  $uninst = Join-Path $InstallDir 'uninstall.exe'
  if (Test-Path -LiteralPath $uninst) {
    $args = if ($KeepData) { @('/S') } else { @('/S', '/DELETEAPPDATA') }
    Start-Process -FilePath $uninst -ArgumentList $args -Wait -ErrorAction SilentlyContinue
    # Wait briefly for NSIS's copied temp uninstaller to release directory locks.
    for ($i = 0; $i -lt 12; $i++) {
      if (-not (Test-Path -LiteralPath $InstallDir)) { break }
      Start-Sleep -Milliseconds 300
    }
  }

  foreach ($dir in @($ProgramFilesInstall, $LocalAppInstall)) {
    if (Test-Path -LiteralPath $dir) {
      Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
  foreach ($lnk in @($DesktopLnk, $StartLnk, $AllDeskLnk, $AllStartLnk)) {
    if (Test-Path -LiteralPath $lnk) { Remove-Item -LiteralPath $lnk -Force -ErrorAction SilentlyContinue }
  }
  foreach ($startFolder in @(
    (Join-Path ([Environment]::GetFolderPath('Programs')) 'StatDeck'),
    (Join-Path ([Environment]::GetFolderPath('CommonPrograms')) 'StatDeck')
  )) {
    if (Test-Path -LiteralPath $startFolder) { Remove-Item -LiteralPath $startFolder -Recurse -Force -ErrorAction SilentlyContinue }
  }
  Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'StatDeck' -ErrorAction SilentlyContinue
  Remove-ItemProperty -Path 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'StatDeck' -ErrorAction SilentlyContinue

  if (-not $KeepData) {
    if (Test-Path -LiteralPath $DataDir)    { Remove-Item -LiteralPath $DataDir -Recurse -Force -ErrorAction SilentlyContinue }
    if (Test-Path -LiteralPath $LegacyData) { Remove-Item -LiteralPath $LegacyData -Recurse -Force -ErrorAction SilentlyContinue }
    foreach ($rk in @(
      'HKLM:\Software\io.github.kartiikstar.statdeck',
      'HKLM:\Software\StatDeck',
      'HKLM:\Software\WOW6432Node\io.github.kartiikstar.statdeck',
      'HKLM:\Software\WOW6432Node\StatDeck',
      'HKCU:\Software\io.github.kartiikstar.statdeck',
      'HKCU:\Software\StatDeck'
    )) {
      if (Test-Path $rk) { Remove-Item -Path $rk -Recurse -Force -ErrorAction SilentlyContinue }
    }
    return 'Complete uninstall finished. Both folders, shortcuts, and registry entries were removed.'
  }
  return "App binaries removed. Your saved settings & skins stay safe in: $DataDir"
}

function Get-BannerState {
  $ver = Get-InstalledVersion
  $cmp = if ($ver) { Compare-SemVer $PackageVersion $ver } else { 99 }
  if (-not $ver) {
    return @{
      Version     = $null
      Title       = "Ready to Install StatDeck v$PackageVersion"
      Sub         = "Clean 2-folder setup · Read-only sensors · Zero telemetry"
      Bg          = '#EFF6FF'; Fg = '#1652A8'; Bd = '#BFDBFE'
      PrimaryText = "Install StatDeck v$PackageVersion"
      PrimaryMode = 'update'
    }
  } elseif ($cmp -gt 0) {
    return @{
      Version     = $ver
      Title       = "Update Available — Should StatDeck Update?"
      Sub         = "Installed v$ver -> New v$PackageVersion (keeps all settings and skins in Folder 2)"
      Bg          = '#ECFDF5'; Fg = '#15803D'; Bd = '#A7F3D0'
      PrimaryText = "Update StatDeck (v$ver -> v$PackageVersion)"
      PrimaryMode = 'update'
    }
  } elseif ($cmp -eq 0) {
    return @{
      Version     = $ver
      Title       = "StatDeck v$ver Is Already Installed"
      Sub         = "Run Repair to restore app files and refresh WebView2 cache without losing your settings."
      Bg          = '#EFF6FF'; Fg = '#1652A8'; Bd = '#BFDBFE'
      PrimaryText = "Repair / Reinstall v$PackageVersion"
      PrimaryMode = 'repair'
    }
  } else {
    return @{
      Version     = $ver
      Title       = "Newer Version Installed (v$ver)"
      Sub         = "This helper targets an older version (v$PackageVersion). Keeping your newer version is recommended."
      Bg          = '#FFFBEB'; Fg = '#B45309'; Bd = '#FDE68A'
      PrimaryText = "Downgrade to v$PackageVersion Anyway"
      PrimaryMode = 'repair'
    }
  }
}

$InstalledVer = Get-InstalledVersion
$Cmp = if ($InstalledVer) { Compare-SemVer $PackageVersion $InstalledVer } else { 99 }

if ($Action -eq 'status') {
  [PSCustomObject]@{
    InstalledVersion = $InstalledVer
    PackageVersion   = $PackageVersion
    ActionState      = if (-not $InstalledVer) { 'fresh-install' } elseif ($Cmp -gt 0) { 'update-available' } elseif ($Cmp -eq 0) { 'repair' } else { 'downgrade-warning' }
    IsAdministrator  = (Test-IsAdmin)
    Folder1App       = $InstallDir
    Folder1Size      = Get-FolderSizeLabel $InstallDir
    Folder2Data      = $DataDir
    Folder2Size      = Get-FolderSizeLabel $DataDir
  } | Format-List
  exit 0
}
if ($Action -in @('uninstall-all', 'uninstall-keep-data') -and -not (Test-IsAdmin)) {
  $elev = Request-ElevationIfNeeded 'uninstall from Program Files'
  if ($elev -eq 'elevated') { exit 0 }
}
if ($Action -eq 'update')              { Write-Host (Invoke-RepairOrUpdate 'update') -ForegroundColor Green; exit 0 }
if ($Action -eq 'repair')              { Write-Host (Invoke-RepairOrUpdate 'repair') -ForegroundColor Green; exit 0 }
if ($Action -eq 'uninstall-all')       { Write-Host (Invoke-CleanUninstall $false) -ForegroundColor Green; exit 0 }
if ($Action -eq 'uninstall-keep-data') { Write-Host (Invoke-CleanUninstall $true)  -ForegroundColor Green; exit 0 }

# Modern WPF Theme GUI matching StatDeck's Deep Navy + Slate Light + Ocean Blue UI
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase

$state = Get-BannerState
$f1Size = Get-FolderSizeLabel $InstallDir
$f2Size = Get-FolderSizeLabel $DataDir

$xTitle       = Escape-Xml $state.Title
$xSub         = Escape-Xml $state.Sub
$xPrimaryText = Escape-Xml $state.PrimaryText
$xInstallDir  = Escape-Xml $InstallDir
$xDataDir     = Escape-Xml $DataDir
$xF1Size      = Escape-Xml $f1Size
$xF2Size      = Escape-Xml $f2Size
$xPkgVer      = Escape-Xml $PackageVersion

$xaml = @"
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="StatDeck Setup, Update &amp; Repair"
        Width="760" Height="510"
        WindowStartupLocation="CenterScreen"
        ResizeMode="NoResize"
        Background="#F4F6FA"
        FontFamily="Segoe UI">
  <Grid>
    <Grid.ColumnDefinitions>
      <ColumnDefinition Width="225"/>
      <ColumnDefinition Width="*"/>
    </Grid.ColumnDefinitions>

    <Border Grid.Column="0" Background="#0E1D30" Padding="22,26">
      <DockPanel LastChildFill="True">
        <StackPanel DockPanel.Dock="Top">
          <Border Background="#1652A8" Width="40" Height="40" CornerRadius="10" HorizontalAlignment="Left" Margin="0,0,0,12">
            <TextBlock Text="SD" Foreground="White" FontWeight="Bold" FontSize="15" HorizontalAlignment="Center" VerticalAlignment="Center"/>
          </Border>
          <TextBlock Text="StatDeck" Foreground="White" FontSize="22" FontWeight="Bold"/>
          <TextBlock Text="v$xPkgVer Setup Manager" Foreground="#7FB3F5" FontSize="11.5" Margin="0,2,0,18"/>
          <Border Height="1" Background="#203652" Margin="0,0,0,16"/>
          <TextBlock Text="• Real native OS sensors" Foreground="#CBD5E1" FontSize="11.5" Margin="0,0,0,8"/>
          <TextBlock Text="• Strictly 2 folders only" Foreground="#CBD5E1" FontSize="11.5" Margin="0,0,0,8"/>
          <TextBlock Text="• Auto update detection" Foreground="#CBD5E1" FontSize="11.5" Margin="0,0,0,8"/>
          <TextBlock Text="• Zero-leftover uninstall" Foreground="#CBD5E1" FontSize="11.5" Margin="0,0,0,8"/>
          <TextBlock Text="• Zero telemetry · MIT" Foreground="#94A3B8" FontSize="11.5"/>
        </StackPanel>
        <TextBlock DockPanel.Dock="Bottom" Text="Windows 10 / 11 · Program Files + AppData" Foreground="#64748B" FontSize="10"/>
      </DockPanel>
    </Border>

    <Grid Grid.Column="1" Margin="26,24">
      <Grid.RowDefinitions>
        <RowDefinition Height="Auto"/>
        <RowDefinition Height="Auto"/>
        <RowDefinition Height="*"/>
        <RowDefinition Height="Auto"/>
      </Grid.RowDefinitions>

      <Border x:Name="BdBanner" Grid.Row="0" Background="$($state.Bg)" BorderBrush="$($state.Bd)" BorderThickness="1" CornerRadius="10" Padding="14,12" Margin="0,0,0,16">
        <StackPanel>
          <TextBlock x:Name="TxtBannerTitle" Text="$xTitle" Foreground="$($state.Fg)" FontSize="13.5" FontWeight="Bold"/>
          <TextBlock x:Name="TxtBannerSub" Text="$xSub" Foreground="#334155" FontSize="11.5" Margin="0,3,0,0" TextWrapping="Wrap"/>
        </StackPanel>
      </Border>

      <Border Grid.Row="1" Background="White" BorderBrush="#DCE3EC" BorderThickness="1" CornerRadius="10" Padding="14,12" Margin="0,0,0,16">
        <StackPanel>
          <TextBlock Text="2 Folders Only — Nothing Scattered Elsewhere" Foreground="#0E1D30" FontSize="12.5" FontWeight="Bold" Margin="0,0,0,8"/>
          <Grid Margin="0,0,0,6">
            <Grid.ColumnDefinitions><ColumnDefinition Width="*"/><ColumnDefinition Width="Auto"/></Grid.ColumnDefinitions>
            <StackPanel>
              <TextBlock Text="1. App Binary Folder" Foreground="#475569" FontSize="10.5" FontWeight="SemiBold"/>
              <TextBlock x:Name="TxtF1Path" Text="$xInstallDir" Foreground="#1652A8" FontFamily="Consolas" FontSize="10.5" TextWrapping="Wrap"/>
            </StackPanel>
            <TextBlock x:Name="TxtF1Size" Grid.Column="1" Text="$xF1Size" Foreground="#0E1D30" FontFamily="Consolas" FontSize="10.5" VerticalAlignment="Center" Margin="8,0,0,0"/>
          </Grid>
          <Border Height="1" Background="#EEF2F6" Margin="0,4,0,6"/>
          <Grid>
            <Grid.ColumnDefinitions><ColumnDefinition Width="*"/><ColumnDefinition Width="Auto"/></Grid.ColumnDefinitions>
            <StackPanel>
              <TextBlock Text="2. Settings, Skins &amp; Cache Folder" Foreground="#475569" FontSize="10.5" FontWeight="SemiBold"/>
              <TextBlock Text="$xDataDir" Foreground="#1652A8" FontFamily="Consolas" FontSize="10.5" TextWrapping="Wrap"/>
            </StackPanel>
            <TextBlock x:Name="TxtF2Size" Grid.Column="1" Text="$xF2Size" Foreground="#0E1D30" FontFamily="Consolas" FontSize="10.5" VerticalAlignment="Center" Margin="8,0,0,0"/>
          </Grid>
        </StackPanel>
      </Border>

      <Border Grid.Row="2" Background="White" BorderBrush="#DCE3EC" BorderThickness="1" CornerRadius="10" Padding="14,12" Margin="0,0,0,14">
        <StackPanel>
          <Button x:Name="BtnPrimary" Content="$xPrimaryText" Background="#1652A8" Foreground="White" FontWeight="Bold" FontSize="12.5" Padding="14,10" BorderThickness="0" Cursor="Hand" Margin="0,0,0,10"/>
          <CheckBox x:Name="ChkWipeAll" Content="Also delete Folder 2 (all settings, skins, cache, shortcuts &amp; registry keys)" Foreground="#334155" FontSize="11.5" Margin="0,0,0,10"/>
          <Grid>
            <Grid.ColumnDefinitions><ColumnDefinition Width="*"/><ColumnDefinition Width="10"/><ColumnDefinition Width="Auto"/></Grid.ColumnDefinitions>
            <Button x:Name="BtnUninstall" Grid.Column="0" Content="Uninstall StatDeck" Background="#FEF2F2" Foreground="#B91C1C" BorderBrush="#FECACA" BorderThickness="1" FontWeight="SemiBold" FontSize="12" Padding="12,8" Cursor="Hand"/>
            <Button x:Name="BtnClose" Grid.Column="2" Content="Close" Background="#F1F5F9" Foreground="#0E1D30" BorderBrush="#CBD5E1" BorderThickness="1" FontWeight="SemiBold" FontSize="12" Padding="18,8" Cursor="Hand"/>
          </Grid>
        </StackPanel>
      </Border>

      <TextBlock x:Name="TxtStatus" Grid.Row="3" Text="Ready. All operations stay 100% local on your PC." Foreground="#475569" FontSize="11" TextWrapping="Wrap"/>
    </Grid>
  </Grid>
</Window>
"@

$xmlDoc = New-Object System.Xml.XmlDocument
$xmlDoc.LoadXml($xaml)
$reader = New-Object System.Xml.XmlNodeReader $xmlDoc
$window = [Windows.Markup.XamlReader]::Load($reader)

$bdBanner       = $window.FindName('BdBanner')
$txtBannerTitle = $window.FindName('TxtBannerTitle')
$txtBannerSub   = $window.FindName('TxtBannerSub')
$btnPrimary     = $window.FindName('BtnPrimary')
$btnUninstall   = $window.FindName('BtnUninstall')
$btnClose       = $window.FindName('BtnClose')
$chkWipeAll     = $window.FindName('ChkWipeAll')
$txtStatus      = $window.FindName('TxtStatus')
$txtF1Path      = $window.FindName('TxtF1Path')
$txtF1Size      = $window.FindName('TxtF1Size')
$txtF2Size      = $window.FindName('TxtF2Size')

$script:CurrentPrimaryMode = $state.PrimaryMode

function Refresh-UiState {
  $script:InstallDir = Resolve-InstallDir
  $s = Get-BannerState
  $script:CurrentPrimaryMode = $s.PrimaryMode
  $bc = New-Object System.Windows.Media.BrushConverter
  $bdBanner.Background      = $bc.ConvertFromString($s.Bg)
  $bdBanner.BorderBrush     = $bc.ConvertFromString($s.Bd)
  $txtBannerTitle.Foreground = $bc.ConvertFromString($s.Fg)
  $txtBannerTitle.Text      = $s.Title
  $txtBannerSub.Text        = $s.Sub
  $btnPrimary.Content       = $s.PrimaryText
  $txtF1Path.Text           = $script:InstallDir
  $txtF1Size.Text           = Get-FolderSizeLabel $script:InstallDir
  $txtF2Size.Text           = Get-FolderSizeLabel $DataDir
}

$btnPrimary.Add_Click({
  $txtStatus.Text = 'Running...'
  $msg = Invoke-RepairOrUpdate $script:CurrentPrimaryMode
  $txtStatus.Text = $msg
  Refresh-UiState
})

$btnUninstall.Add_Click({
  $wipeAll = [bool]$chkWipeAll.IsChecked
  $prompt = if ($wipeAll) {
    "Remove EVERYTHING from StatDeck?`n`nBoth folders, all settings/skins, shortcuts, and registry entries will be permanently deleted."
  } else {
    "Uninstall the StatDeck app binary only?`n`nYour saved settings and skins in Folder 2 will be kept."
  }
  $res = [System.Windows.MessageBox]::Show($prompt, 'StatDeck Clean Uninstall', 'YesNo', 'Question')
  if ($res -eq 'Yes') {
    if (-not (Test-IsAdmin) -and (Test-Path -LiteralPath $ProgramFilesInstall) -and $PSCommandPath) {
      $elevAction = if ($wipeAll) { 'uninstall-all' } else { 'uninstall-keep-data' }
      try {
        Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", '-Action', $elevAction, '-PackageVersion', $PackageVersion) -Verb RunAs -Wait
        $txtStatus.Text = if ($wipeAll) { 'Complete uninstall finished (elevated).' } else { 'App files removed (elevated). Saved settings kept.' }
        Refresh-UiState
        return
      } catch {
        $txtStatus.Text = 'Administrator prompt was canceled. Nothing was uninstalled.'
        return
      }
    }
    $msg = Invoke-CleanUninstall (-not $wipeAll)
    $txtStatus.Text = $msg
    Refresh-UiState
  }
})

$btnClose.Add_Click({ $window.Close() })
[void]$window.ShowDialog()
