; ============================================================
;  LA English — kịch bản tạo bộ cài Windows (Inno Setup 6)
;  Biên dịch:  "%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe" LA-English.iss
;  Cần có trước: installer\exe\LA English.exe (build bằng PyInstaller từ app\server.py)
;  Nên dùng build.ps1: tự build exe, bộ cài đầy đủ và gói cập nhật nhỏ (/DUpdateOnly, không kèm video)
;  Ý tưởng & phát triển: Linh Anh Digital — linhanhdigital.com
; ============================================================
#ifndef AppName
  #define AppName "LA English"
#endif
#ifndef AppVersion
  #define AppVersion "1.6.0"
#endif
#ifndef AppGuid
  #define AppGuid "77E0ABA4-7548-56D5-BBF9-E002C73A4E1B"
#endif
#define AppPublisher "Linh Anh Digital"
#define AppURL "https://linhanhdigital.com"
#ifndef AppExe
  #define AppExe "LA English.exe"
#endif
#define Src "..\app"

[Setup]
AppId={{{#AppGuid}}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#AppPublisher}
AppPublisherURL={#AppURL}
AppSupportURL={#AppURL}
AppUpdatesURL={#AppURL}
AppCopyright=© 2026 {#AppPublisher}
VersionInfoVersion={#AppVersion}
VersionInfoDescription=LA English — Học tiếng Anh giao tiếp qua video hội thoại
; Cài cho người dùng hiện tại, không cần quyền Administrator
PrivilegesRequired=lowest
DefaultDirName={autopf}\{#AppName}
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
UninstallDisplayIcon={app}\{#AppExe}
UninstallDisplayName={#AppName}
SetupIconFile={#Src}\assets\logo.ico
WizardStyle=modern
WizardImageFile=wizard-large.bmp,wizard-large@2x.bmp
WizardSmallImageFile=wizard-small.bmp,wizard-small@2x.bmp
OutputDir=Output
#ifdef UpdateOnly
OutputBaseFilename=LA-English-Update-{#AppVersion}
#else
OutputBaseFilename=LA-English-Setup-{#AppVersion}
#endif
; Video MP4 đã nén sẵn → không nén lại cho nhanh
Compression=lzma2/fast
SolidCompression=no
CloseApplications=yes
RestartApplications=no
ShowLanguageDialog=no

[Languages]
Name: "vi"; MessagesFile: "compiler:Default.isl"

[Messages]
SetupAppTitle=Cài đặt
SetupWindowTitle=Cài đặt - %1
UninstallAppTitle=Gỡ cài đặt
UninstallAppFullTitle=Gỡ cài đặt %1
ButtonBack=< &Quay lại
ButtonNext=&Tiếp >
ButtonInstall=&Cài đặt
ButtonOK=OK
ButtonCancel=Huỷ
ButtonYes=&Có
ButtonYesToAll=Có với &tất cả
ButtonNo=&Không
ButtonNoToAll=K&hông với tất cả
ButtonFinish=&Hoàn tất
ButtonBrowse=&Chọn...
ButtonWizardBrowse=&Chọn...
ExitSetupTitle=Thoát cài đặt
ExitSetupMessage=Việc cài đặt chưa xong. Nếu thoát bây giờ, chương trình sẽ không được cài.%n%nBạn có muốn thoát trình cài đặt?
WelcomeLabel1=Chào mừng bạn đến với trình cài đặt [name]
WelcomeLabel2=Trình cài đặt sẽ cài [name/ver] vào máy tính của bạn.%n%nLA English giúp bạn học tiếng Anh giao tiếp qua 84 video hội thoại: song ngữ Anh–Việt, luyện nói, nghe chép, ngữ pháp, trắc nghiệm và flashcard.%n%nBấm Tiếp để tiếp tục.
WizardSelectDir=Chọn thư mục cài đặt
SelectDirDesc=[name] sẽ được cài vào đâu?
SelectDirLabel3=Trình cài đặt sẽ cài [name] vào thư mục sau.
SelectDirBrowseLabel=Bấm Tiếp để tiếp tục. Muốn chọn thư mục khác, bấm Chọn.
DiskSpaceGBLabel=Cần ít nhất [gb] GB dung lượng ổ đĩa trống.
DiskSpaceMBLabel=Cần ít nhất [mb] MB dung lượng ổ đĩa trống.
WizardSelectTasks=Chọn tác vụ bổ sung
SelectTasksDesc=Bạn muốn trình cài đặt làm thêm những gì?
SelectTasksLabel2=Chọn các tác vụ bổ sung khi cài [name], rồi bấm Tiếp.
WizardReady=Sẵn sàng cài đặt
ReadyLabel1=Trình cài đặt đã sẵn sàng cài [name] vào máy tính của bạn.
ReadyLabel2a=Bấm Cài đặt để bắt đầu, hoặc Quay lại để xem lại lựa chọn.
ReadyLabel2b=Bấm Cài đặt để bắt đầu.
ReadyMemoDir=Thư mục cài đặt:
ReadyMemoTasks=Tác vụ bổ sung:
WizardPreparing=Đang chuẩn bị cài đặt
WizardInstalling=Đang cài đặt
InstallingLabel=Vui lòng chờ trong khi [name] được cài vào máy tính (khoảng 1 GB video, có thể mất vài phút)...
StatusExtractFiles=Đang chép tệp...
StatusCreateIcons=Đang tạo lối tắt...
StatusCreateDirs=Đang tạo thư mục...
StatusSavingUninstall=Đang lưu thông tin gỡ cài đặt...
FinishedHeadingLabel=Hoàn tất cài đặt [name]
FinishedLabelNoIcons=[name] đã được cài vào máy tính của bạn.
FinishedLabel=[name] đã được cài vào máy tính. Mở ứng dụng bằng biểu tượng LA English trên màn hình hoặc trong menu Start.
ClickFinish=Bấm Hoàn tất để đóng trình cài đặt.
ConfirmUninstall=Bạn có chắc muốn gỡ %1 khỏi máy tính?%n%nLưu ý: tiến độ học nằm trong trình duyệt và không bị xoá. Nên dùng nút Sao lưu trong ứng dụng trước khi gỡ.
UninstallStatusLabel=Đang gỡ %1 khỏi máy tính...
UninstalledAll=Đã gỡ %1 khỏi máy tính.
DirExistsTitle=Thư mục đã tồn tại
DirExists=Thư mục:%n%n%1%n%nđã tồn tại. Vẫn cài vào thư mục này?
SetupAlreadyRunning=Trình cài đặt đang chạy rồi.

[CustomMessages]
vi.CreateDesktopIcon=Tạo biểu tượng trên màn hình &Desktop
vi.AdditionalIcons=Lối tắt:
vi.LaunchProgram=Mở %1 ngay
vi.UninstallProgram=Gỡ cài đặt %1
vi.ProgramOnTheWeb=%1 trên web

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "exe\{#AppExe}"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\index.html"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\app.js"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\style.css"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\manifest.webmanifest"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\HUONG_DAN.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\data\lessons.js"; DestDir: "{app}\data"; Flags: ignoreversion
Source: "{#Src}\assets\*"; DestDir: "{app}\assets"; Flags: ignoreversion
#ifndef UpdateOnly
Source: "{#Src}\media\*.jpg"; DestDir: "{app}\media"; Flags: ignoreversion
Source: "{#Src}\media\*.mp4"; DestDir: "{app}\media"; Flags: ignoreversion nocompression
#endif

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExe}"; IconFilename: "{app}\assets\logo.ico"; Comment: "Học tiếng Anh giao tiếp qua video hội thoại"
Name: "{group}\Hướng dẫn sử dụng"; Filename: "{app}\HUONG_DAN.txt"
Name: "{group}\{cm:ProgramOnTheWeb,Linh Anh Digital}"; Filename: "{#AppURL}"
Name: "{group}\{cm:UninstallProgram,{#AppName}}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; IconFilename: "{app}\assets\logo.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExe}"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent
; cập nhật từ trong ứng dụng: chạy lại máy chủ, trang đang mở tự tải lại
Filename: "{app}\{#AppExe}"; Parameters: "--no-browser"; Flags: nowait; Check: IsAppUpdate

[UninstallRun]
; tắt máy chủ LA English nếu đang chạy, để gỡ được tệp
Filename: "{sys}\taskkill.exe"; Parameters: "/F /IM ""{#AppExe}"""; Flags: runhidden; RunOnceId: "StopLAEnglish"

[Code]
function IsAppUpdate: Boolean;
begin
  Result := ExpandConstant('{param:LAEUPDATE|0}') = '1';
end;

#ifdef UpdateOnly
function InitializeSetup: Boolean;
begin
  { gói cập nhật không kèm video → chỉ dùng khi máy đã cài LA English }
  Result := RegKeyExists(HKEY_CURRENT_USER, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{' + '{#AppGuid}' + '}_is1');
  if not Result then
    MsgBox('Đây là gói cập nhật, chỉ dùng khi máy đã cài LA English.' + #13#10#13#10 +
      'Hãy tải bộ cài đầy đủ LA-English-Setup tại github.com/ngank491/LA-English/releases', mbInformation, MB_OK);
end;
#endif

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Code: Integer;
begin
  { tắt máy chủ đang chạy để thay được file .exe }
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /IM "{#AppExe}"', '', SW_HIDE, ewWaitUntilTerminated, Code);
  Sleep(500);
  Result := '';
end;
