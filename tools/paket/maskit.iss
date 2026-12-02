; MaskIt — Inno-Setup-Rezept fuer den Windows-Installer.
;
; Nicht von Hand aufrufen: `tools/paket/windows_bauen.py` setzt die zwei
; Werte und ruft ISCC. `Fassung` kommt aus `app/serve.py` — die einzige
; Quelle —, `Quelle` ist das Verzeichnis, das PyInstaller gebaut hat.
;
; Installiert OHNE Administratorrechte in den Benutzerordner. Ein
; Werkzeug, das nichts ausser den eigenen Einstellungen schreibt, braucht
; keine Rechte am ganzen Rechner.

#ifndef Fassung
  #error "Fassung fehlt — ueber windows_bauen.py bauen"
#endif
#ifndef Quelle
  #error "Quelle fehlt — ueber windows_bauen.py bauen"
#endif

[Setup]
; Die Kennung bleibt ueber alle Fassungen gleich — daran erkennt Windows
; ein Update statt einer zweiten Installation. Eigene Kennung, damit
; MaskIt nie in einen fremden Programmordner installiert.
AppId={{F326AF18-7016-4F4D-AB7B-37E30C40064F}
AppName=MaskIt
AppVersion={#Fassung}
AppVerName=MaskIt {#Fassung}
AppPublisher=MaskIt
AppPublisherURL=https://github.com/raulgruber15-afk/MaskIt
AppSupportURL=https://github.com/raulgruber15-afk/MaskIt/issues
DefaultDirName={autopf}\MaskIt
DefaultGroupName=MaskIt
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputBaseFilename=MaskIt-{#Fassung}-x64-setup
SetupIconFile=..\..\app\static\favicon.ico
UninstallDisplayIcon={app}\MaskIt.exe
; Das Modell (1,2 GB) laesst sich kaum komprimieren — Gewichte sind fast
; Zufallszahlen. Es liegt deshalb unkomprimiert im Installer; alles andere
; komprimiert, aber nicht als ein einziger Block, sonst muss beim
; Installieren alles am Stueck entpackt werden.
Compression=lzma2
SolidCompression=no
WizardStyle=modern
; Eine laufende MaskIt sperrt MaskIt.exe («DeleteFile Code 5»). Das Setup
; schliesst sie selbst: zuerst hoeflich ueber den Restart Manager, und
; falls sie im Infobereich weiterlaeuft, in PrepareToInstall hart.
CloseApplications=force
CloseApplicationsFilter=MaskIt.exe
RestartApplications=no
; Die Sprache nach der Region, nicht nach der Oberflaechensprache: eine
; englische Oberflaeche mit Region Schweiz waehlte sonst Italienisch.
; Gemessen an einem Probe-Installer: mit `locale` kommt Deutsch.
LanguageDetectionMethod=locale

[Languages]
Name: "de"; MessagesFile: "compiler:Languages\German.isl"
Name: "fr"; MessagesFile: "compiler:Languages\French.isl"
Name: "it"; MessagesFile: "compiler:Languages\Italian.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#Quelle}\*"; DestDir: "{app}"; Excludes: "\_internal\maskit\runs\*"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#Quelle}\_internal\maskit\runs\*"; DestDir: "{app}\_internal\maskit\runs"; Flags: ignoreversion recursesubdirs createallsubdirs nocompression
; Die Lizenztexte. Das Windows-Paket traegt keine AGPL- oder GPL-Bibliothek.
Source: "..\..\LICENSE"; DestDir: "{app}\lizenzen"; Flags: ignoreversion
Source: "..\..\LIZENZ.md"; DestDir: "{app}\lizenzen"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\MaskIt"; Filename: "{app}\MaskIt.exe"
Name: "{autodesktop}\MaskIt"; Filename: "{app}\MaskIt.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\MaskIt.exe"; Description: "{cm:LaunchProgram,MaskIt}"; Flags: nowait postinstall skipifsilent

[Code]
// ⚠️ Bei hoher Skalierung (gemessen bei 250 %) schneidet Inno Setup das
// Kaestchen in beiden Listen links ab — Aufgaben und Schlussseite, im
// modernen wie im klassischen Stil. Rechts vom Text laesst es sich nicht
// setzen; eingerueckt ist es ganz sichtbar. Am Probe-Installer geprueft.
procedure InitializeWizard;
begin
  WizardForm.TasksList.Offset := WizardForm.TasksList.Offset + ScaleX(6);
  WizardForm.RunList.Offset := WizardForm.RunList.Offset + ScaleX(6);
end;

// Sitzt MaskIt nur im Infobereich, antwortet sie dem Restart Manager
// nicht. Dann bleibt die Sperre — also vor dem Kopieren beenden. Nur
// Prozesse namens MaskIt.exe; ein Fehlschlag haelt das Setup nicht auf.
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Ergebnis: Integer;
begin
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /T /IM MaskIt.exe', '',
       SW_HIDE, ewWaitUntilTerminated, Ergebnis);
  Sleep(1000);
  Result := '';
end;
