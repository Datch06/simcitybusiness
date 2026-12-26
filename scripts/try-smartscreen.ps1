# What Windows says when a player opens the installer they downloaded. For a throwaway machine: it may switch SmartScreen on.
#   try-smartscreen.ps1 -Folder <where the installer is> -Pictures <folder>
# Marks a copy as coming from the internet, opens it through Explorer as a double-click does, reads the windows on screen and
# takes pictures. It then does what the README tells a player: "More info", "Run anyway", a picture of the installer that
# opens, and stops it before anything is installed. It presses these two words and nothing else.
# Exit 0: the warning was seen and the installer opened this way. Exit 1: not so.
# Windows PowerShell 5.1, plain ASCII.
param([Parameter(Mandatory)][string]$Folder, [Parameter(Mandatory)][string]$Pictures)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, UIAutomationClient, UIAutomationTypes

New-Item -ItemType Directory -Force -Path $Pictures | Out-Null
$report = Join-Path $Pictures 'what-windows-said.txt'
function Say([string]$line) { Write-Host $line; Add-Content -Path $report -Value $line -Encoding UTF8 }

function Picture([string]$name) {
  try {
    $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
    $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
    $i.Save((Join-Path (Resolve-Path $Pictures) "$name.png"))
  } catch { Say "no picture $name : $($_.Exception.Message)" }
}

function Value([string]$key, [string]$name) {
  $found = Get-ItemProperty -Path $key -Name $name -ErrorAction SilentlyContinue
  if ($found) { $found.$name } else { '(not set)' }
}

$explorerKey = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer'
$policyKey = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\System'
function State([string]$when) {
  Say "--- $when"
  Say "SmartScreenEnabled: $(Value $explorerKey 'SmartScreenEnabled')"
  Say "policy EnableSmartScreen: $(Value $policyKey 'EnableSmartScreen') / level: $(Value $policyKey 'ShellSmartScreenLevel')"
}

$os = Get-CimInstance Win32_OperatingSystem
Say "system: $($os.Caption) $($os.Version), language $([System.Globalization.CultureInfo]::InstalledUICulture.Name)"
Say "smartscreen.exe present: $(Test-Path (Join-Path $env:SystemRoot 'System32\smartscreen.exe'))"
Say "EnableLUA (user account control): $(Value 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System' 'EnableLUA')"
Say "interactive session: $([Environment]::UserInteractive), explorer running: $([bool](Get-Process explorer -ErrorAction SilentlyContinue))"
State 'as the machine comes'

# Switched on only where it is not: the two places Windows reads it from.
if ((Value $explorerKey 'SmartScreenEnabled') -notin 'Warn', 'RequireAdmin') { Set-ItemProperty -Path $explorerKey -Name 'SmartScreenEnabled' -Value 'Warn' }
if ((Value $policyKey 'EnableSmartScreen') -ne 1) {
  New-Item -Path $policyKey -Force -ErrorAction SilentlyContinue | Out-Null
  Set-ItemProperty -Path $policyKey -Name 'EnableSmartScreen' -Value 1 -Type DWord
  Set-ItemProperty -Path $policyKey -Name 'ShellSmartScreenLevel' -Value 'Warn' -Type String
}
State 'for the try'

$made = @(Get-ChildItem -Path $Folder -Filter '*-windows.exe')
if ($made.Count -ne 1) { Say "installer not found in $Folder ($($made.Count))"; exit 1 }
$downloads = Join-Path $env:USERPROFILE 'Downloads'
New-Item -ItemType Directory -Force -Path $downloads | Out-Null
$copy = Join-Path $downloads $made[0].Name
Copy-Item -Path $made[0].FullName -Destination $copy -Force
Set-Content -Path $copy -Stream Zone.Identifier -Value "[ZoneTransfer]", "ZoneId=3", "HostUrl=https://github.com/"
Say "--- the file: $($made[0].Name), unsigned: $((Get-AuthenticodeSignature $copy).Status)"
Say ((Get-Content -Path $copy -Stream Zone.Identifier) -join ' ')

$automation = [System.Windows.Automation.AutomationElement]
$everything = [System.Windows.Automation.Condition]::TrueCondition
function Windows-OnScreen {
  foreach ($w in $automation::RootElement.FindAll([System.Windows.Automation.TreeScope]::Children, $everything)) {
    try {
      $owner = (Get-Process -Id $w.Current.ProcessId -ErrorAction SilentlyContinue).ProcessName
      $words = @($w.Current.Name)
      foreach ($e in $w.FindAll([System.Windows.Automation.TreeScope]::Descendants, $everything)) {
        if ($e.Current.Name) { $words += "[$($e.Current.ControlType.ProgrammaticName -replace 'ControlType\.','')] $($e.Current.Name)" }
      }
      [pscustomobject]@{ Owner = $owner; Title = $w.Current.Name; Words = $words; Element = $w }
    } catch {}
  }
}

Picture '1-before'
Say '--- double-click'
Start-Process -FilePath explorer.exe -ArgumentList "`"$copy`""

$setup = [System.IO.Path]::GetFileNameWithoutExtension($copy)
$verdict = 'NOTHING'
$seen = $null
foreach ($turn in 1..30) {
  Start-Sleep -Seconds 3
  $open = @(Windows-OnScreen)
  $seen = $open | Where-Object { $_.Owner -eq 'smartscreen' -or ($_.Words -join ' ') -match 'Windows protected your PC|SmartScreen (prevented|can.t be reached)' } | Select-Object -First 1
  if ($seen) { $verdict = 'SMARTSCREEN'; break }
  $seen = $open | Where-Object { $_.Title -match 'Security Warning' } | Select-Object -First 1
  if ($seen) { $verdict = 'OTHER-WARNING'; break }
  # The installer runs under its own name, or as the .tmp it unpacks itself into.
  if (Get-Process | Where-Object { $_.ProcessName -eq $setup -or $_.ProcessName -like "$setup*.tmp" }) {
    Start-Sleep -Seconds 5
    $seen = @(Windows-OnScreen) | Where-Object { $_.Owner -like "$setup*" } | Select-Object -First 1
    $verdict = 'STARTED-WITHOUT-WARNING'; break
  }
}
Start-Sleep -Seconds 2
Picture '2-after-the-double-click'

if ($seen) {
  Say "--- words read, window of $($seen.Owner)"
  $seen.Words | ForEach-Object { Say "  $_" }
}
Say '--- every window on screen'
Windows-OnScreen | ForEach-Object { Say "  $($_.Owner): $($_.Title)" }
Say "smartscreen process: $([bool](Get-Process smartscreen -ErrorAction SilentlyContinue))"
Say "VERDICT: $verdict"

# The window of the warning, asked for again each time: pressing "More info" draws it anew.
function Warning-Window {
  Windows-OnScreen | Where-Object { ($_.Words -join ' ') -match 'Windows protected your PC' } | Select-Object -First 1
}
function Press([string]$name) {
  foreach ($turn in 1..10) {
    $warning = Warning-Window
    if ($warning) {
      $named = New-Object System.Windows.Automation.PropertyCondition($automation::NameProperty, $name)
      foreach ($e in $warning.Element.FindAll([System.Windows.Automation.TreeScope]::Descendants, $named)) {
        try {
          $e.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
          Say "pressed: $name"
          return $true
        } catch { Say "cannot press $name : $($_.Exception.Message)" }
      }
    }
    Start-Sleep -Seconds 2
  }
  Say "not found: $name"
  return $false
}

$through = $false
if ($verdict -eq 'SMARTSCREEN' -and (Press 'More info')) {
  Start-Sleep -Seconds 3
  Picture '3-more-info'
  $warning = Warning-Window
  if ($warning) {
    Say '--- words read after More info'
    $warning.Words | ForEach-Object { Say "  $_" }
  }
  if (Press 'Run anyway') {
    foreach ($turn in 1..30) {
      Start-Sleep -Seconds 2
      $installer = Windows-OnScreen | Where-Object { $_.Owner -like "$setup*" -and $_.Title } | Select-Object -First 1
      if ($installer) { break }
    }
    Start-Sleep -Seconds 3
    Picture '4-the-installer'
    if ($installer) {
      $through = $true
      Say "--- the installer that opened: $($installer.Title)"
      $installer.Words | ForEach-Object { Say "  $_" }
    } else { Say 'no window of the installer after Run anyway' }
  }
}
Say "RUN ANYWAY LEADS TO THE INSTALLER: $through"
# Stopped before anything is installed.
Get-Process | Where-Object { $_.ProcessName -like "$setup*" } | Stop-Process -Force -ErrorAction SilentlyContinue
if (-not $through) { exit 1 }
