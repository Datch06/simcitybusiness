; The Windows installer, made by scripts/desktop.js, which gives the names, the version and the folders.
; For one person, without the password of an administrator. The company of the player is never touched, not even when leaving.
#define Program AppName + ".exe"

[Setup]
AppId={{E7B1C9A4-5D0E-4C1B-9A63-2F8D4A7C5B10}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppName}
AppPublisherURL={#Address}
AppSupportURL={#Address}
VersionInfoVersion={#AppVersion}
DefaultDirName={localappdata}\Programs\{#AppName}
PrivilegesRequired=lowest
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
ShowLanguageDialog=auto
WizardStyle=modern
ArchitecturesAllowed={#Kind}
ArchitecturesInstallIn64BitMode={#Kind}
MinVersion=10.0
Compression=lzma2/max
SolidCompression=yes
; A program left open does not close when the installer asks: it is closed, or the update stops on an error.
CloseApplications=force
SetupIconFile=icon.ico
#ifdef Sign
; Given by scripts/desktop.js when there is a certificate: the installer and what removes the game are signed.
SignTool=game
#endif
UninstallDisplayIcon={app}\{#Program}
OutputDir={#Out}
OutputBaseFilename={#OutName}

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "fr"; MessagesFile: "compiler:Languages\French.isl"
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"
Name: "de"; MessagesFile: "compiler:Languages\German.isl"
Name: "it"; MessagesFile: "compiler:Languages\Italian.isl"
Name: "ptbr"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"

[InstallDelete]
; A new version leaves nothing of the old game behind.
Type: filesandordirs; Name: "{app}\resources\app"

[Files]
Source: "{#From}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#Program}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#Program}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#Program}"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent
