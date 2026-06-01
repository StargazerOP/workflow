// 避免重复声明 categories（某些页面可能已提前定义）
if (typeof categories === 'undefined') {
    var categories = [
    {
    "id": "Recommended Actions",
      "name": "Recommended Actions(推荐工具)",
      "subcategories": []

    },
    {
      "id": "control",
      "name": "Control Flow Component(控制流组件)",
      "subcategories": [
        {
          "id": "flow",
          "name": "流程控制",
          "icon": "🔄"
        },
        {
          "id": "endpoint",
          "name": "端点",
          "icon": "🏁"
        }
      ]
    },
    {
      "id": "development_api(开发与api)",
      "name": "Development & API(开发与API)",
      "subcategories": [
        {
          "id": "interaction(交互)",
          "name": "Interaction(交互)",
          "icon": "🖱️",
          "tools": [
            "is.workflow.actions.comment",
            "is.workflow.actions.runworkflow",
            "is.workflow.actions.showresult",
            "is.workflow.actions.ask",
            "is.workflow.actions.output",
            "is.workflow.actions.runapplescript",
            "com.apple.shortcuts.CreateWorkflowAction",
            "is.workflow.actions.properties.safariwebpage",
            "is.workflow.actions.getitemname",
            "is.workflow.actions.alert",
            "is.workflow.actions.waittoreturn",
            "is.workflow.actions.safari.geturl",
            "is.workflow.actions.runextension",
            "is.workflow.actions.viewresult",
            "dk.simonbs.Scriptable.RunScriptInlineIntent",
            "dk.simonbs.Scriptable.ParameterizedRunScriptIntent",
            "is.workflow.actions.getonscreencontent",
            "AsheKube.app.a-Shell-mini.ExecuteCommandIntent",
            "com.appliedphasor.working-copy.PushRepositoryIntent"
          ]
        },
        {
          "id": "network_connectivity(网络与连接)",
          "name": "Network & Connectivity(网络与连接)",
          "icon": "🌐",
          "tools": [
            "is.workflow.actions.url",
            "is.workflow.actions.openurl",
            "is.workflow.actions.urlencode",
            "is.workflow.actions.url.expand",
            "is.workflow.actions.geturlcomponent",
            "is.workflow.actions.downloadurl",
            "is.workflow.actions.getwebpagecontents",
            "is.workflow.actions.runsshscript",
            "is.workflow.actions.url.getheaders",
            "is.workflow.actions.openxcallbackurl",
            "com.google.chrome.ios.OpenInChromeIntent",
            "com.sindresorhus.Actions.IsReachableIntent",
            "com.appliedphasor.working-copy.CloneRepositoryIntent",
            "app.surfed.app.OpenURLIntent"
          ]
        },
        {
          "id": "variable(变量)",
          "name": "Variable(变量)",
          "icon": "🔢",
          "tools": [
            "is.workflow.actions.setvariable",
            "is.workflow.actions.getvariable",
            "is.workflow.actions.number",
            "is.workflow.actions.getitemtype",
            "is.workflow.actions.appendvariable",
            "dk.simonbs.DataJar.CheckIfValueExistsIntent",
            "dk.simonbs.DataJar.GetValueIntent",
            "is.workflow.actions.getclassaction",
            "com.sindresorhus.Actions.GlobalVariableGetText",
            "com.sindresorhus.Actions.GlobalVariableSetText",
            "dk.simonbs.DataJar.GetTypeOfValueIntent",
            "dk.simonbs.DataJar.ViewValueIntent",
            "ke.bou.GizmoPack.UniversalVariablesIntent"
          ]
        },
        {
          "id": "others(其他)",
          "name": "Others(其他)",
          "icon": "📦",
          "tools": [
            "is.workflow.actions.filter.apps",
            "com.apple.shortcuts.OpenNavigationDestinationAction",
            "is.workflow.actions.openworkflow",
            "is.workflow.actions.runshellscript",
            "is.workflow.actions.nothing",
            "is.workflow.actions.quit.app",
            "is.workflow.actions.detect.address",
            "is.workflow.actions.base64encode",
            "is.workflow.actions.runjavascriptonwebpage",
            "AsheKube.app.a-Shell.ExecuteCommandIntent",
            "com.appliedphasor.working-copy.CommitRepositoryIntent",
            "dk.simonbs.DataJar.GetChildCountIntent",
            "ch.marcela.ada.LibTerm.RunCommandIntent",
            "com.sindresorhus.Actions.GetActionsVersion"
          ]
        },
        {
          "id": "text_editing(文本编辑)",
          "name": "Text Editing(文本编辑)",
          "icon": "✍️",
          "tools": [
            "is.workflow.actions.text.replace",
            "is.workflow.actions.detect.link",
            "is.workflow.actions.text.split",
            "is.workflow.actions.count",
            "is.workflow.actions.text.combine",
            "is.workflow.actions.detect.text",
            "is.workflow.actions.text.changecase",
            "is.workflow.actions.gethtmlfromrichtext",
            "is.workflow.actions.text.match",
            "is.workflow.actions.text.match.getgroup",
            "is.workflow.actions.getmarkdownfromrichtext",
            "is.workflow.actions.getrichtextfromhtml",
            "is.workflow.actions.detect.phonenumber",
            "is.workflow.actions.hash",
            "is.workflow.actions.getnameofemoji",
            "is.workflow.actions.detect.emailaddress",
            "com.sindresorhus.Actions.RemoveDuplicateLinesIntent",
            "is.workflow.actions.correctspelling",
            "com.sindresorhus.Actions.RemoveNonPrintableCharactersIntent",
            "com.sindresorhus.Actions.RemoveEmojiIntent",
            "com.sindresorhus.Actions.TransformTextIntent",
            "com.sindresorhus.Actions.TrimWhitespaceIntent",
            "dk.simonbs.Jayson.PrettifyJSONIntent",
            "com.sindresorhus.Actions.RemoveEmptyLinesIntent"
          ]
        },
        {
          "id": "date(日期)",
          "name": "Date(日期)",
          "icon": "📅",
          "tools": [
            "is.workflow.actions.format.date",
            "is.workflow.actions.adjustdate",
            "is.workflow.actions.date",
            "is.workflow.actions.gettimebetweendates",
            "is.workflow.actions.detect.date",
            "is.workflow.actions.converttimezone"
          ]
        },
        {
          "id": "file_data(文件与数据)",
          "name": "File & Data(文件与数据)",
          "icon": "📂",
          "tools": [
            "is.workflow.actions.getmyworkflows",
            "is.workflow.actions.setitemname",
            "is.workflow.actions.detect.images",
            "is.workflow.actions.gettypeaction",
            "dk.simonbs.Scriptable.CreateFileBookmarkIntent",
            "is.workflow.actions.gettextfrompdf",
            "is.workflow.actions.pinboard.get",
            "AsheKube.app.a-Shell-mini.PutFileIntent",
            "AsheKube.app.a-Shell-mini.GetFileIntent",
            "AsheKube.app.a-Shell.PutFileIntent",
            "AsheKube.app.a-Shell.GetFileIntent",
            "dk.simonbs.DataJar.SetValueIntent",
            "com.sindresorhus.Actions.GetUniformTypeIdentifierIntent",
            "com.sindresorhus.Actions.SetUniformTypeIdentifier",
            "com.appliedphasor.working-copy.WriteFileIntent",
            "dk.simonbs.DataJar.DeleteValueIntent",
            "is.workflow.actions.getparentdirectory",
            "com.sindresorhus.Actions.GenerateCSVIntent"
          ]
        },
        {
          "id": "dictionary(词典)",
          "name": "Dictionary(词典)",
          "icon": "📖",
          "tools": [
            "is.workflow.actions.dictionary",
            "is.workflow.actions.detect.dictionary",
            "com.sindresorhus.Actions.PrettyPrintDictionariesIntent",
            "dk.simonbs.DataJar.GetKeysIntent",
            "is.workflow.actions.getvalueforkey",
            "is.workflow.actions.setvalueforkey"
          ]
        },
        {
          "id": "math(数学)",
          "name": "Math(数学)",
          "icon": "➕",
          "tools": [
            "is.workflow.actions.math",
            "is.workflow.actions.calculateexpression",
            "is.workflow.actions.round",
            "is.workflow.actions.format.number",
            "is.workflow.actions.number.random",
            "is.workflow.actions.detect.number",
            "is.workflow.actions.statistics"
          ]
        },
        {
          "id": "list(列表)",
          "name": "List(列表)",
          "icon": "📋",
          "tools": [
            "is.workflow.actions.list",
            "dk.simonbs.DataJar.InsertValueInArrayIntent",
            "is.workflow.actions.getitemfromlist",
            "com.sindresorhus.Actions.RemoveFromListIntent",
            "com.sindresorhus.Actions.AddToListIntent",
            "com.sindresorhus.Actions.RemoveDuplicatesFromListIntent",
            "com.sindresorhus.Actions.FilterListIntent"
          ]
        },
        {
          "id": "measurement(测量)",
          "name": "Measurement(测量)",
          "icon": "📏",
          "tools": [
            "is.workflow.actions.measurement.create",
            "is.workflow.actions.measurement.convert",
            "is.workflow.actions.format.filesize"
          ]
        },
        {
          "id": "audio(音频)",
          "name": "Audio(音频)",
          "icon": "🎵",
          "tools": [
            "is.workflow.actions.dictatetext",
            "is.workflow.actions.speaktext"
          ]
        },
        {
          "id": "translation(翻译)",
          "name": "Translation(翻译)",
          "icon": "🌍",
          "tools": [
            "is.workflow.actions.text.translate"
          ]
        }
      ]
    },
    {
      "id": "home_smart_devices(家庭与智能设备)",
      "name": "Home & Smart Devices(家庭与智能设备)",
      "subcategories": [
        {
          "id": "smart_home(智能家居)",
          "name": "Smart Home(智能家居)",
          "icon": "🏠",
          "tools": [
            "com.apple.TVRemoteUIService.WakeAppleTVIntent",
            "com.apple.TVRemoteUIService.LaunchApplicationIntent",
            "com.apple.TVRemoteUIService.PauseContentIntent",
            "com.apple.TVRemoteUIService.ReduceLoudSoundsIntent",
            "is.workflow.actions.setplaybackdestination",
            "is.workflow.actions.gethomeaccessorystate",
            "is.workflow.actions.homeaccessory",
            "com.apple.TVRemoteUIService.ToggleCaptionsIntent",
            "is.workflow.actions.intercom",
            "io.robbie.HomeAssistant.RenderTemplateIntent",
            "io.robbie.HomeAssistant.CallServiceIntent"
          ]
        },
        {
          "id": "device_control(其他智能设备控制)",
          "name": "Device Control(其他智能设备控制)",
          "icon": "⚙️",
          "tools": [
            "com.apple.TVRemoteUIService.LaunchRemoteIntent",
            "com.apple.TVRemoteUIService.SleepAppleTVIntent",
            "com.apple.TVRemoteUIService.SwitchUserAccountIntent",
            "com.apple.TVRemoteUIService.ToggleSystemAppearanceIntent",
            "is.workflow.actions.listeningmode.set",
            "is.workflow.actions.handoff",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXStartRemoteWatchScreenIntent",
            "codes.rambo.AirBuddyHelper.GetDevicesListIntent",
            "fyi.lunar.Lunar.RotateScreenIntent",
            "fyi.lunar.Lunar.ConnectSidecarIntent",
            "fyi.lunar.Lunar.ThreeAboveOneMonitorLayoutIntent",
            "codes.rambo.AirBuddyHelper.ConnectHeadsetIntent",
            "codes.rambo.AirBuddyHelper.GetDeviceStatusIntent"
          ]
        },
        {
          "id": "car_control(汽车控制)",
          "name": "Car Control(汽车控制)",
          "icon": "🚗",
          "tools": [
            "com.rivian.ios.consumer.OpenFrunkIntent",
            "com.rivian.ios.consumer.UnlockDoorsIntent",
            "com.rivian.ios.consumer.CloseFrunkIntent",
            "com.rivian.ios.consumer.OpenLiftgateIntent",
            "com.rivian.ios.consumer.CloseLiftgateIntent"
          ]
        }
      ]
    },
    {
      "id": "lifestyle_social(生活方式与社交)",
      "name": "Lifestyle & Social(生活方式与社交)",
      "subcategories": [
        {
          "id": "weather_location(天气与地理位置)",
          "name": "Weather & Location(天气与地理位置)",
          "icon": "☀️",
          "tools": [
            "is.workflow.actions.weather.currentconditions",
            "is.workflow.actions.properties.locations",
            "is.workflow.actions.location",
            "is.workflow.actions.weather.forecast",
            "is.workflow.actions.properties.weather.conditions",
            "is.workflow.actions.properties.parkedcar",
            "is.workflow.actions.getcurrentlocation",
            "is.workflow.actions.gethalfwaypoint",
            "is.workflow.actions.getdistance",
            "com.apple.weather.WeatherIntent",
            "com.grailr.CARROTweather.CurrentForecastIntent",
            "io.pushcut.Pushcut.ShowNotificationIntent",
            "is.workflow.actions.filter.locations"
          ]
        },
        {
          "id": "content_service_integration(内容与服务集成)",
          "name": "Content & Service Integration(内容与服务集成)",
          "icon": "🔗",
          "tools": [
            "com.fandango.fandango.UpcomingOrderIntent",
            "com.bloombuilt.dayone-mac.CreateEntryIntent",
            "com.christianselig.Apollo.OpenSubredditIntent"
          ]
        },
        {
          "id": "contacts_communication(联系人与通讯)",
          "name": "Contacts & Communication(联系人与通讯)",
          "icon": "📞",
          "tools": [
            "is.workflow.actions.email",
            "is.workflow.actions.contacts",
            "is.workflow.actions.phonenumber",
            "is.workflow.actions.selectcontacts",
            "com.apple.mobilephone.call",
            "is.workflow.actions.filter.contacts",
            "is.workflow.actions.sendmessage",
            "is.workflow.actions.selectphone",
            "is.workflow.actions.detect.contacts",
            "is.workflow.actions.properties.contacts",
            "is.workflow.actions.selectemail",
            "is.workflow.actions.setters.contacts",
            "is.workflow.actions.addnewcontact",
            "com.apple.facetime.facetime"
          ]
        },
        {
          "id": "social_sharing(社交与分享)",
          "name": "Social & Sharing(社交与分享)",
          "icon": "📤",
          "tools": [
            "is.workflow.actions.share",
            "is.workflow.actions.tweet",
            "org.joinmastodon.app.SendPostIntent",
            "com.christianselig.Apollo.OpenUserIntent",
            "is.workflow.actions.postonfacebook"
          ]
        },
        {
          "id": "mobility_local_life(出行与本地生活)",
          "name": "Mobility & Local Life(出行与本地生活)",
          "icon": "🗺️",
          "tools": [
            "is.workflow.actions.searchlocalbusinesses",
            "is.workflow.actions.ride.requestride"
          ]
        }
      ]
    },
    {
      "id": "productivity_utilities(生产力与实用工具)",
      "name": "Productivity & Utilities(生产力与实用工具)",
      "subcategories": [
        {
          "id": "calendar,_reminders_tasks(日历提醒与任务)",
          "name": "Calendar, Reminders & Tasks(日历提醒与任务)",
          "icon": "🗓️",
          "tools": [
            "is.workflow.actions.filter.calendarevents",
            "is.workflow.actions.addnewreminder",
            "com.flexibits.fantastical2.iphone.FKRUpcomingCalendarItemIntent",
            "com.flexibits.fantastical2.iphone.FKRShowScheduleIntent",
            "com.flexibits.fantastical2.iphone.FKRChangeCalendarSetIntent",
            "com.flexibits.fantastical2.iphone.FKROpenOnDateIntent",
            "is.workflow.actions.notification",
            "is.workflow.actions.getupcomingreminders",
            "is.workflow.actions.filter.reminders",
            "is.workflow.actions.properties.reminders",
            "is.workflow.actions.addnewevent",
            "is.workflow.actions.properties.calendarevents",
            "is.workflow.actions.removeevents",
            "is.workflow.actions.getupcomingevents",
            "is.workflow.actions.removereminders",
            "is.workflow.actions.showincalendar",
            "is.workflow.actions.setters.calendarevents",
            "com.flexibits.fantastical2.iphone.FKRChangeCalendarViewIntent",
            "is.workflow.actions.setters.reminders",
            "is.workflow.actions.reminders.showlist",
            "com.joehribar.toggl.StopTimeEntryIntent",
            "com.omnigroup.OmniFocus3.MacAppStore.ShowFromChoiceIntent",
            "is.workflow.actions.readinglist",
            "com.apple.reminders.TTRCreateListAppIntent",
            "com.apple.reminders.TTRSearchRemindersAppIntent",
            "com.bloombuilt.dayone-ios.CreateEntryIntent",
            "com.flexibits.fantastical2.iphone.FKRCreateFromInputIntent",
            "com.joehribar.toggl.ContinueTimeEntryIntent",
            "com.joehribar.toggl.AddTimeEntryIntent",
            "com.joehribar.toggl.CheckTimeLoggedIntent",
            "com.ideasoncanvas.mindnode.ios.MNCExportTasksIntent",
            "is.workflow.actions.todoist.add",
            "is.workflow.actions.addnewcalendar",
            "com.todoist.ios.CreateTaskIntent",
            "com.leomehlig.today.AddTaskIntent"
          ]
        },
        {
          "id": "location_maps(位置与地图)",
          "name": "Location & Maps(位置与地图)",
          "icon": "🗺️",
          "tools": [
            "is.workflow.actions.gettraveltime",
            "is.workflow.actions.getdirections",
            "is.workflow.actions.setparkedcar",
            "is.workflow.actions.getparkedcarlocation",
            "is.workflow.actions.searchmaps",
            "is.workflow.actions.getmapslink",
            "is.workflow.actions.address"
          ]
        },
        {
          "id": "app_window_management(应用与窗口管理)",
          "name": "App & Window Management(应用与窗口管理)",
          "icon": "🖥️",
          "tools": [
            "is.workflow.actions.openapp",
            "is.workflow.actions.resizewindow",
            "is.workflow.actions.movewindow",
            "com.sindresorhus.One-Thing.GetTextIntent",
            "com.sindresorhus.One-Thing.SetTextIntent",
            "com.apple.clock.OpenTab",
            "is.workflow.actions.dismisssiri",
            "is.workflow.actions.returntohomescreen",
            "is.workflow.actions.filter.windows",
            "com.hegenberg.BetterTouchTool.SendKeyboardShortcutIntent",
            "com.lukilabs.lukiapp.OpenCraftIntent",
            "is.workflow.actions.hide.app",
            "com.apple.Notes.OpenAppLocationLinkAction",
            "com.apple.Notes.ChangeSettingLinkAction",
            "com.apple.Notes.OpenAccountLinkAction",
            "is.workflow.actions.splitscreen",
            "fyi.lunar.Lunar.VerticalMonitorLayoutIntent",
            "com.apple.shortcuts.DeleteWorkflowAction"
          ]
        },
        {
          "id": "file_document_operations(文件与文档操作)",
          "name": "File & Document Operations(文件与文档操作)",
          "icon": "📄",
          "tools": [
            "is.workflow.actions.filter.files",
            "is.workflow.actions.documentpicker.save",
            "is.workflow.actions.file",
            "is.workflow.actions.openin",
            "is.workflow.actions.previewdocument",
            "is.workflow.actions.getrichtextfrommarkdown",
            "is.workflow.actions.properties.files",
            "is.workflow.actions.documentpicker.open",
            "is.workflow.actions.file.select",
            "is.workflow.actions.file.createfolder",
            "is.workflow.actions.file.getfoldercontents",
            "is.workflow.actions.file.delete",
            "is.workflow.actions.makepdf",
            "is.workflow.actions.print",
            "is.workflow.actions.makezip",
            "is.workflow.actions.unzip",
            "is.workflow.actions.file.append",
            "is.workflow.actions.filter.articles",
            "is.workflow.actions.makeimagefrompdfpage",
            "is.workflow.actions.file.rename",
            "is.workflow.actions.extracttextfromimage",
            "is.workflow.actions.airdropdocument",
            "is.workflow.actions.finder.getselectedfiles",
            "com.lukilabs.lukiapp.QuickAddIntent",
            "com.apple.iWork.Numbers.TSADocumentOpenIntent",
            "com.apple.iWork.Numbers.TSADocumentCreateIntent",
            "com.apple.Pages.TSADocumentOpenIntent",
            "com.apple.iWork.Pages.TSADocumentOpenIntent",
            "com.apple.iWork.Pages.TSADocumentCreateIntent",
            "com.apple.Pages.TSADocumentCreateIntent",
            "com.apple.iWork.Keynote.TSADocumentOpenIntent",
            "com.apple.iWork.Keynote.KNDocumentRehearseIntent",
            "com.apple.iWork.Keynote.TSADocumentCreateIntent",
            "is.workflow.actions.file.move",
            "is.workflow.actions.file.reveal",
            "com.ideasoncanvas.mindnode.macos.MNCNewDocumentIntent",
            "com.ideasoncanvas.mindnode.ios.MNCViewDocumentIntent",
            "com.ideasoncanvas.mindnode.ios.MNCNewDocumentIntent",
            "com.ideasoncanvas.mindnode.ios.MNCExportDocumentIntent",
            "is.workflow.actions.splitpdf",
            "maccatalyst.com.Christopher-Hannah.Text-Case.TextCaseIntent",
            "is.workflow.actions.dropbox.savefile",
            "com.apple.Keynote.KNDocumentPlayIntent",
            "com.sindresorhus.Actions.GetFilePathIntent",
            "com.Christopher-Hannah.Text-Case.ReplaceIntent",
            "app.cyan.taio.SaveClippingIntent",
            "com.agiletortoise.Drafts5.QueryWorkspaceIntent",
            "com.agiletortoise.Drafts5.CaptureIntent",
            "com.agiletortoise.Drafts5.OpenDraftIntent",
            "com.Christopher-Hannah.Text-Case.TextCaseIntent",
            "is.workflow.actions.dropbox.open",
            "com.apple.Numbers.TNiOSAddValuesToSpreadsheetIntent",
            "com.apple.Numbers.TNiOSAddValuesToFormIntent",
            "com.sindresorhus.Actions.OverwriteFile",
            "com.apple.iWork.Numbers.TNiOSAddValuesToSpreadsheetIntent"
          ]
        },
        {
          "id": "clipboard_i/o(剪贴板与输入输出)",
          "name": "Clipboard & I/O(剪贴板与输入输出)",
          "icon": "📋",
          "tools": [
            "is.workflow.actions.setclipboard",
            "is.workflow.actions.getclipboard",
            "com.ideasoncanvas.mindnode.ios.MNCQuickEntryIntent",
            "com.sindresorhus.Actions.AskForText",
            "com.wiheads.paste.GetItemAtIndexIntent",
            "com.ZoZoApp.ZoZoApp.CopyContentsToClipboard"
          ]
        },
        {
          "id": "others(其他)",
          "name": "Others(其他)",
          "icon": "📦",
          "tools": [
            "is.workflow.actions.gettext",
            "com.iconfactory.Tot.QueryDotIntent",
            "com.iconfactory.Tot.SetDotIntent",
            "com.joehribar.toggl.FormatDurationIntent",
            "com.sindresorhus.Actions.RandomColorIntent",
            "com.sindresorhus.Actions.RandomTextIntent"
          ]
        },
        {
          "id": "network,_communication_search(网络与通信与搜索)",
          "name": "Network, Communication & Search(网络与通信与搜索)",
          "icon": "🔍",
          "tools": [
            "is.workflow.actions.sendemail",
            "is.workflow.actions.getarticle",
            "is.workflow.actions.showwebpage",
            "is.workflow.actions.searchweb",
            "com.openai.chat.AskIntent",
            "is.workflow.actions.searchappstore",
            "is.workflow.actions.getwifi",
            "is.workflow.actions.getipaddress",
            "com.microsoft.msedge.OpenInChromeIntent",
            "com.google.chrome.ios.OpenInChromeIncognitoIntent",
            "com.google.chrome.ios.SearchInChromeIntent"
          ]
        },
        {
          "id": "system_device_operations(系统（本机）与设备操作)",
          "name": "System & Device Operations(系统（本机）与设备操作)",
          "icon": "⚙️",
          "tools": [
            "is.workflow.actions.stagemanager.set",
            "is.workflow.actions.personalhotspot.set",
            "is.workflow.actions.getdevicedetails",
            "is.workflow.actions.setvolume",
            "is.workflow.actions.dnd.set",
            "is.workflow.actions.lowpowermode.set",
            "is.workflow.actions.wifi.set",
            "is.workflow.actions.bluetooth.set",
            "is.workflow.actions.setbrightness",
            "is.workflow.actions.cellulardata.set",
            "is.workflow.actions.timer.start",
            "is.workflow.actions.airplanemode.set",
            "is.workflow.actions.getbatterylevel",
            "is.workflow.actions.flashlight",
            "is.workflow.actions.vibrate",
            "is.workflow.actions.takescreenshot",
            "is.workflow.actions.reboot",
            "is.workflow.actions.openpasswords",
            "is.workflow.actions.setairdropreceiving",
            "is.workflow.actions.announcenotifications.set",
            "is.workflow.actions.vpn.set",
            "is.workflow.actions.orientationlock.set",
            "is.workflow.actions.nightshift.set",
            "is.workflow.actions.truetone.set",
            "is.workflow.actions.lockscreen",
            "is.workflow.actions.startscreensaver",
            "is.workflow.actions.displaysleep",
            "is.workflow.actions.sleep",
            "is.workflow.actions.logout",
            "fyi.lunar.Lunar.HorizontalMonitorLayoutIntent",
            "is.workflow.actions.personalhotspot.password.set",
            "is.workflow.actions.personalhotspot.password.get",
            "com.sindresorhus.Actions.IsOnlineIntent",
            "com.sindresorhus.Actions.Authenticate",
            "com.sindresorhus.Actions.IsBluetoothOnIntent",
            "com.sindresorhus.Actions.IsLowPowerModeIntent",
            "is.workflow.actions.dnd.getfocus",
            "com.sindresorhus.Actions.IsCellularDataOn",
            "com.sindresorhus.Actions.IsConnectedToVPNIntent",
            "com.sindresorhus.Actions.IsSilentModeOnIntent",
            "com.sindresorhus.Actions.GetDeviceOrientationIntent",
            "com.sindresorhus.Actions.GetBatteryStateIntent",
            "com.sindresorhus.Actions.GetDeviceDetailsExtended"
          ]
        },
        {
          "id": "media_barcode(多媒体与条码)",
          "name": "Media & Barcode(多媒体与条码)",
          "icon": "📷",
          "tools": [
            "is.workflow.actions.generatebarcode",
            "is.workflow.actions.scanbarcode",
            "com.sindresorhus.Actions.ScanQRCodesInImageIntent",
            "is.workflow.actions.makeimagefromrichtext"
          ]
        },
        {
          "id": "third-party_services_integrations(第三方服务与集成)",
          "name": "Third-party Services & Integrations(第三方服务与集成)",
          "icon": "🔗",
          "tools": [
            "com.apple.shortcuts.SearchShortcutsAction",
            "is.workflow.actions.properties.appstore",
            "is.workflow.actions.evernote.get",
            "is.workflow.actions.evernote.getlink",
            "is.workflow.actions.evernote.append",
            "is.workflow.actions.evernote.new",
            "com.Matter.MatterApp.SaveToMatterIntent",
            "is.workflow.actions.wordpress.post",
            "com.bloombuilt.dayone-ios.ShowEntriesIntent",
            "com.joehribar.toggl.CheckProjectTimeTrackedIntent",
            "is.workflow.actions.instapaper.add",
            "is.workflow.actions.pocket.add",
            "is.workflow.actions.pinboard.add",
            "com.openai.chat.OpenVoiceModeIntent"
          ]
        },
        {
          "id": "accessibility_appearance(辅助功能与外观)",
          "name": "Accessibility & Appearance(辅助功能与外观)",
          "icon": "♿",
          "tools": [
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleSoundDetectionIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXSetSoundDetectorIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXSetBackgroundSoundIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleBackgroundSoundsIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXSetBackgroundSoundVolumeIntent",
            "is.workflow.actions.wallpaper.set",
            "is.workflow.actions.appearance",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleReduceMotionIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleWhitePointIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleTransparencyIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleMonoAudioIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleLEDFlashIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleSmartInvertIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleAssistiveTouchIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleVoiceControlIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXSetLargeTextIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleContrastIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleZoomIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleLiveCaptionsIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleColorFiltersIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleVoiceOverIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleAudioDescriptionsIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleClassicInvertIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleCaptionsIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXToggleSwitchControlIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXStartGuidedAccessIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXStartSpeakScreenIntent",
            "com.apple.AccessibilityUtilities.AXSettingsShortcuts.AXStartMagnifierIntent",
            "com.sindresorhus.Actions.IsDarkModeIntent"
          ]
        }
      ]
    },
    {
      "id": "entertainment_media(娱乐与媒体)",
      "name": "Entertainment & Media(娱乐与媒体)",
      "subcategories": [
        {
          "id": "photo_image(图片与照片处理)",
          "name": "Photo & Image(图片与照片处理)",
          "icon": "🖼️",
          "tools": [
            "is.workflow.actions.getlatestlivephotos",
            "is.workflow.actions.makegif",
            "is.workflow.actions.savetocameraroll",
            "is.workflow.actions.filter.photos",
            "is.workflow.actions.takephoto",
            "is.workflow.actions.image.removebackground",
            "is.workflow.actions.image.convert",
            "is.workflow.actions.overlaytext",
            "is.workflow.actions.selectphoto",
            "is.workflow.actions.overlayimageonimage",
            "is.workflow.actions.image.resize",
            "is.workflow.actions.image.crop",
            "is.workflow.actions.properties.images",
            "is.workflow.actions.image.rotate",
            "is.workflow.actions.image.combine",
            "is.workflow.actions.getlastscreenshot",
            "is.workflow.actions.deletephotos",
            "is.workflow.actions.getlastphoto",
            "is.workflow.actions.image.mask",
            "is.workflow.actions.filter.images",
            "is.workflow.actions.image.flip",
            "is.workflow.actions.getframesfromimage",
            "is.workflow.actions.avairyeditphoto",
            "is.workflow.actions.posters.switch",
            "is.workflow.actions.photos.createalbum",
            "is.workflow.actions.imgur.upload",
            "com.sindresorhus.Actions.CreateColorImageIntent",
            "is.workflow.actions.addframetogif",
            "is.workflow.actions.posters.get",
            "com.sindresorhus.Actions.GetUnsplashImageIntent",
            "com.sindresorhus.Actions.BlurImages",
            "is.workflow.actions.lightroom.import",
            "is.workflow.actions.getlatestbursts",
            "com.sindresorhus.Actions.GetAverageColorOfImage",
            "is.workflow.actions.removefromalbum",
            "is.workflow.actions.getlatestphotoimport"
          ]
        },
        {
          "id": "audio_music(音频与音乐)",
          "name": "Audio & Music(音频与音乐)",
          "icon": "🎶",
          "tools": [
            "is.workflow.actions.encodemedia",
            "is.workflow.actions.getcurrentsong",
            "is.workflow.actions.pausemusic",
            "com.sindresorhus.Actions.GetAudioPlaybackDestinationIntent",
            "is.workflow.actions.playsound",
            "is.workflow.actions.exportsong",
            "is.workflow.actions.recordaudio",
            "is.workflow.actions.properties.music",
            "com.sindresorhus.Actions.IsAudioPlayingIntent",
            "is.workflow.actions.playmusic",
            "com.charliemchapman.dark-noise.StartNoiseWithDurationIntent",
            "com.apple.musicrecognition.RecognizeMusicIntent",
            "is.workflow.actions.filter.music",
            "com.apple.VoiceMemos.SearchRecordings",
            "com.apple.VoiceMemos.CreateFolder",
            "com.apple.VoiceMemos.ChangeRecordingPlaybackSetting",
            "is.workflow.actions.skipforward",
            "is.workflow.actions.skipback",
            "is.workflow.actions.addmusictoupnext",
            "is.workflow.actions.clearupnext"
          ]
        },
        {
          "id": "tv_casting(电视与投屏)",
          "name": "TV & Casting(电视与投屏)",
          "icon": "📺",
          "tools": [
            "is.workflow.actions.handoffplayback",
            "com.apple.TVRemoteUIService.SkipContentIntent"
          ]
        },
        {
          "id": "media_search_recognition(媒体搜索与识别)",
          "name": "Media Search & Recognition(媒体搜索与识别)",
          "icon": "🔍",
          "tools": [
            "is.workflow.actions.giphy",
            "is.workflow.actions.seek",
            "is.workflow.actions.searchitunes",
            "com.apple.news.FRTodayIntent",
            "is.workflow.actions.properties.itunesstore"
          ]
        },
        {
          "id": "video(视频处理)",
          "name": "Video(视频处理)",
          "icon": "🎥",
          "tools": [
            "is.workflow.actions.getlastvideo",
            "is.workflow.actions.trimvideo",
            "is.workflow.actions.makevideofromgif",
            "is.workflow.actions.takevideo"
          ]
        },
        {
          "id": "podcast(播客)",
          "name": "Podcast(播客)",
          "icon": "🎙️",
          "tools": [
            "is.workflow.actions.searchpodcasts",
            "is.workflow.actions.podcasts.subscribe",
            "is.workflow.actions.getpodcastsfromlibrary",
            "is.workflow.actions.properties.podcastshow",
            "is.workflow.actions.getepisodesforpodcast",
            "is.workflow.actions.properties.podcast",
            "is.workflow.actions.playpodcast",
            "fm.overcast.overcast.OCPlayIntent",
            "fm.overcast.overcast.OCCurrentEpisodeInfoIntent"
          ]
        },
        {
          "id": "speech_voice(朗读与语音)",
          "name": "Speech & Voice(朗读与语音)",
          "icon": "🗣️",
          "tools": [
            "is.workflow.actions.makespokenaudiofromtext",
            "com.apple.VoiceMemos.RecordVoiceMemoIntent",
            "com.apple.VoiceMemos.PlaybackVoiceMemoIntent",
            "com.apple.VoiceMemos.SelectRecording",
            "com.apple.VoiceMemos.OpenFolder"
          ]
        },
        {
          "id": "albums_playlists(多媒体专辑与播放列表)",
          "name": "Albums & Playlists(多媒体专辑与播放列表)",
          "icon": "🎵",
          "tools": [
            "is.workflow.actions.addtoplaylist",
            "is.workflow.actions.get.playlist",
            "is.workflow.actions.createplaylist"
          ]
        },
        {
          "id": "others(其他)",
          "name": "Others(其他)",
          "icon": "📦",
          "tools": [
            "is.workflow.actions.showinstore"
          ]
        },
        {
          "id": "multimedia_albums_playlists(多媒体专辑与播放列表)",
          "name": "Multimedia Albums & Playlists(多媒体专辑与播放列表)",
          "icon": "🎶",
          "tools": [
            "com.apple.iWork.Keynote.KNDocumentPlayIntent"
          ]
        },
        {
          "id": "books_reading(书籍与阅读)",
          "name": "Books & Reading(书籍与阅读)",
          "icon": "📚",
          "tools": [
            "com.apple.iBooksX.PlayAudiobookIntent",
            "com.apple.iBooksX.OpenDefaultCollectionIntent",
            "com.apple.iBooksX.OpenTabBarItemIntent",
            "com.apple.iBooksX.SearchBooksIntent",
            "com.apple.iBooksX.OpenBookIntent",
            "com.apple.iBooksX.BookReaderNavigatePagesIntent",
            "com.apple.iBooksX.BookReaderChangePageNavigationIntent",
            "com.apple.iBooksX.BookReaderChangeThemeIntent"
          ]
        }
      ]
    },
    {
      "id": "flow_control(流程控制)",
      "name": "Flow Control(流程控制)",
      "subcategories": [
        {
          "id": "flow_control(流程控制)",
          "name": "Flow Control(流程控制)",
          "icon": "🔄",
          "tools": [
            "is.workflow.actions.choosefrommenu",
            "is.workflow.actions.conditional",
            "is.workflow.actions.choosefromlist",
            "is.workflow.actions.repeat.each",
            "is.workflow.actions.exit",
            "is.workflow.actions.delay",
            "is.workflow.actions.repeat.count"
          ]
        }
      ]
    },
    {
      "id": "education_reference(教育与参考)",
      "name": "Education & Reference(教育与参考)",
      "subcategories": [
        {
          "id": "education_reference(教育与参考)",
          "name": "Education & Reference(教育与参考)",
          "icon": "📚",
          "tools": [
            "com.amazon.Lassen.BookOpenSiriDonationIntent",
            "is.workflow.actions.properties.articles",
            "is.workflow.actions.rss",
            "com.apple.news.FRTagIntent",
            "is.workflow.actions.detectlanguage",
            "is.workflow.actions.showdefinition",
            "is.workflow.actions.rss.extract",
            "is.workflow.actions.pocket.get",
            "in.muditbhargava.LookUp.ClipboardSearchIntent",
            "in.muditbhargava.LookUp.AddToCollectionIntent",
            "com.google.OPA.OPAAskGoogleIntent",
            "in.muditbhargava.LookUp.FindCollectedWordsIntent",
            "ai.perplexity.app.QueryPerplexity"
          ]
        }
      ]
    },
    {
      "id": "health_fitness(健康与健身)",
      "name": "Health & Fitness(健康与健身)",
      "subcategories": [
        {
          "id": "health_fitness(健康与健身)",
          "name": "Health & Fitness(健康与健身)",
          "icon": "💪",
          "tools": [
            "is.workflow.actions.workout.start",
            "is.workflow.actions.health.quantity.log",
            "is.workflow.actions.health.workout.log",
            "is.workflow.actions.filter.health.quantity",
            "is.workflow.actions.properties.health.quantity"
          ]
        }
      ]
    },
    {
      "id": "business_finance(商务与金融)",
      "name": "Business & Finance(商务与金融)",
      "subcategories": [
        {
          "id": "business_finance(商务与金融)",
          "name": "Business & Finance(商务与金融)",
          "icon": "💼",
          "tools": [
            "is.workflow.actions.trello.add.card",
            "com.joehribar.toggl.StartTimeEntryIntent",
            "is.workflow.actions.venmo.pay",
            "com.omnigroup.OmniFocus3.MacAppStore.AddTaskIntent",
            "com.joehribar.toggl.AddProjectIntent",
            "com.atlassian.jira.app.CreateIssueIntent",
            "com.atlassian.jira.app.OpenIssueIntent",
            "com.atlassian.jira.app.RunJQLIntent",
            "com.omnigroup.OmniFocus3.iOS.AddTaskIntent",
            "is.workflow.actions.trello.get",
            "is.workflow.actions.trello.add.list",
            "is.workflow.actions.venmo.request",
            "is.workflow.actions.trello.add.board"
          ]
        }
      ]
    }
  ];
}

function getIconForCategory(categoryName) {
    const iconMap = {
        "control": "fas fa-sitemap",
        "development_api(开发与api)": "fas fa-code",
        "home_smart_devices(家庭与智能设备)": "fas fa-home",
        "lifestyle_social(生活方式与社交)": "fas fa-users",
        "productivity_utilities(生产力与实用工具)": "fas fa-briefcase",
        "entertainment_media(娱乐与媒体)": "fas fa-photo-video",
        "flow_control(流程控制)": "fas fa-random",
        "education_reference(教育与参考)": "fas fa-book-open",
        "health_fitness(健康与健身)": "fas fa-heartbeat",
        "business_finance(商务与金融)": "fas fa-chart-line",
        "task": "fas fa-tasks",
        "default": "fas fa-folder"
    };
    // 查找匹配的键（处理括号中的中文）
    const key = Object.keys(iconMap).find(k => categoryName.toLowerCase().includes(k.split('(')[0].toLowerCase()));
    return iconMap[key] || iconMap['default'];
}

// 初始化工具栏
async function initToolbox() {
    console.log("Initializing new three-level sidebar...");

    const toolboxContainer = document.getElementById('toolbox-container');
    if (!toolboxContainer) {
        console.error("Toolbox container #toolbox-container not found");
        return;
    }
    toolboxContainer.innerHTML = ''; // Clear previous content

    try {
        const response = await fetch('static/js/data/tboxItem.json');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        // 将其设为全局变量，以便其他脚本（如ai_chat.js）可以访问
        const items = await response.json();
        window.toolboxItems = items;
        window.allToolboxItems = items; // Also assign to allToolboxItems for prediction
        console.log("Successfully loaded toolbox items from tboxItem.json and set to window.toolboxItems and window.allToolboxItems");
    } catch (error) {
        console.error("Could not load toolbox items:", error);
        toolboxContainer.innerHTML = '<p class="error" style="color: red; padding: 10px;">Error loading tools. Check console for details.</p>';
        return;
    }

    toolboxContainer.classList.add('three-level-sidebar'); // Add new main class

    // 添加工具栏标题和搜索按钮的容器
    const headerContainer = document.createElement('div');
    headerContainer.className = 'toolbox-header-container';
    
    const toolboxTitle = document.createElement('div');
    toolboxTitle.className = 'toolbox-title';
    
    const titleText = document.createElement('span');
    titleText.className = 'toolbox-title-text';
    titleText.textContent = 'Actions';
    
    toolboxTitle.appendChild(titleText);
    headerContainer.appendChild(toolboxTitle);
    
    const toolboxControls = document.createElement('div');
    toolboxControls.className = 'toolbox-header-controls';

    const actionsToggleButton = document.createElement('button');
    actionsToggleButton.id = 'actions-toggle-btn';
    actionsToggleButton.className = 'toolbox-icon-button';
    actionsToggleButton.innerHTML = '<i class="fas fa-chevron-left"></i>';
    actionsToggleButton.title = '隐藏 Actions';
    actionsToggleButton.setAttribute('aria-label', '隐藏 Actions');
    actionsToggleButton.addEventListener('click', () => {
        if (window.DebugPanel && window.DebugPanel.toggleActionsCollapsed) {
            window.DebugPanel.toggleActionsCollapsed();
        } else {
            document.body.classList.toggle('actions-collapsed');
            window.dispatchEvent(new Event('resize'));
        }
    });

    toolboxControls.appendChild(actionsToggleButton);

    // 添加搜索按钮
    const searchButton = document.createElement('button');
    searchButton.className = 'toolbox-search-button toolbox-icon-button';
    searchButton.innerHTML = '<i class="fas fa-search"></i>';
    searchButton.title = '搜索组件';
    
    // 将搜索按钮添加到headerContainer中
    toolboxControls.appendChild(searchButton);
    headerContainer.appendChild(toolboxControls);
    toolboxContainer.appendChild(headerContainer);

    // 添加搜索输入框容器（默认隐藏）
    const searchInputContainer = document.createElement('div');
    searchInputContainer.className = 'toolbox-search-input-container';
    searchInputContainer.style.display = 'none'; // 默认隐藏
    
    // 添加搜索输入框
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.className = 'toolbox-search';
    searchInput.placeholder = '搜索组件...';
    let isComposing = false;   //监听用户是否正在进行输入

    searchInput.addEventListener('compositionstart', () => {
        isComposing = true;
    });

    searchInput.addEventListener('compositionend', (event) => {
        isComposing = false;
        filterToolboxItems(event);
    });

    searchInput.addEventListener('input', (event) => {
        if (!isComposing) {
            filterToolboxItems(event);
        }
    });
    
    // 添加关闭按钮 - 放在搜索框内部
    const closeButton = document.createElement('button');
    closeButton.className = 'toolbox-search-close';
    closeButton.innerHTML = '×';
    closeButton.title = '关闭搜索';
    
    searchInputContainer.appendChild(searchInput);
    searchInputContainer.appendChild(closeButton); // 将关闭按钮添加到搜索框容器中
    
    // 添加搜索框容器（在提示栏之前）
    toolboxContainer.appendChild(searchInputContainer);

    // 添加顶部提示栏
    const hintBar = document.createElement('div');
    hintBar.className = 'toolbox-hint-bar';
    
    const hintIcon = document.createElement('span');
    hintIcon.className = 'toolbox-hint-icon';
    hintIcon.innerHTML = '💡';
    
    const hintText = document.createElement('span');
    hintText.className = 'toolbox-hint-text';
    hintText.textContent = '拖拽动作项到右侧画布创建工作流';
    
    hintBar.appendChild(hintIcon);
    hintBar.appendChild(hintText);
    toolboxContainer.appendChild(hintBar);
    
    // 搜索交互逻辑
    let isSearchExpanded = false;
    
    // 搜索按钮点击事件
    searchButton.addEventListener('click', () => {
        if (!isSearchExpanded) {
            expandSearch();
        } else {
            collapseSearch();
        }
    });
    
    // 关闭按钮点击事件
    closeButton.addEventListener('click', () => {
        collapseSearch();
    });
    
    // 展开搜索框
    function expandSearch() {
        isSearchExpanded = true;
        searchInputContainer.style.display = 'flex'; // 显示搜索框容器
        searchInput.focus();
    }
    
    // 收起搜索框
    function collapseSearch() {
        isSearchExpanded = false;
        searchInputContainer.style.display = 'none'; // 隐藏搜索框容器
        searchInput.value = '';
        // 清除搜索结果
        filterToolboxItems({ target: { value: '' } });
    }

    // Create items container
    const itemsContainer = document.createElement('div');
    itemsContainer.className = 'sidebar-items-container';
    
    // Group items by category and subcategory
    const groupedItems = {};
    window.toolboxItems.forEach(item => {
        const cat = item.category || 'Uncategorized';
        const subcat = item.subcategory || 'General';
        if (!groupedItems[cat]) {
            groupedItems[cat] = {};
        }
        if (!groupedItems[cat][subcat]) {
            groupedItems[cat][subcat] = [];
        }
        groupedItems[cat][subcat].push(item);
    });

    // Build the three-level structure
    for (const categoryId in groupedItems) {
        const categoryConfig = categories.find(c => c.id === categoryId) || { name: categoryId };
        // 移除括号中的内容用于显示
        const categoryDisplayName = categoryConfig.name.replace(/\([^)]*\)/g, '').trim();

        const categoryDiv = document.createElement('div');
        categoryDiv.className = 'sidebar-category';

        const categoryTitle = document.createElement('button');
        categoryTitle.className = 'sidebar-level1-title';
        const iconClass = getIconForCategory(categoryId);
        categoryTitle.innerHTML = `
            <i class="fas fa-chevron-right"></i>
            <span class="category-icon"><i class="${iconClass}"></i></span>
            <span class="truncate">${categoryDisplayName}</span>
        `;
        categoryTitle.onclick = (e) => toggleLevel(e.currentTarget);
        categoryDiv.appendChild(categoryTitle);

        const categoryContent = document.createElement('div');
        categoryContent.className = 'sidebar-level-content level2-container';
        
        const subcategories = groupedItems[categoryId];
        for (const subcategoryId in subcategories) {
            const subcategoryConfig = categoryConfig.subcategories?.find(sc => sc.id === subcategoryId) || { name: subcategoryId };
            // 移除括号中的内容用于显示
            const subcategoryDisplayName = subcategoryConfig.name.replace(/\([^)]*\)/g, '').trim();

            const subcategoryDiv = document.createElement('div');
            subcategoryDiv.className = 'sidebar-subcategory';

            const subcategoryTitle = document.createElement('button');
            subcategoryTitle.className = 'sidebar-level2-title';
            subcategoryTitle.innerHTML = `
                <i class="fas fa-chevron-right"></i>
                <span class="truncate">${subcategoryDisplayName}</span>
            `;
            subcategoryTitle.onclick = (e) => {
                e.stopPropagation(); // Prevent category from toggling
                toggleLevel(e.currentTarget);
            };
            subcategoryDiv.appendChild(subcategoryTitle);

            const subcategoryContent = document.createElement('div');
            subcategoryContent.className = 'sidebar-level-content level3-container';
            
            subcategories[subcategoryId].forEach(item => {
                const toolItem = createToolItem(item);
                subcategoryContent.appendChild(toolItem);
            });

            subcategoryDiv.appendChild(subcategoryContent);
            categoryContent.appendChild(subcategoryDiv);
        }
        
        categoryDiv.appendChild(categoryContent);
        itemsContainer.appendChild(categoryDiv);
    }

    toolboxContainer.appendChild(itemsContainer);
    
    // 创建底部控制区域容器
    const bottomControls = document.createElement('div');
    bottomControls.className = 'toolbox-bottom-controls';

    // 1. 添加预测开关 (Prediction Switch)
    const predictionControl = createToggleControl(
        'prediction-switch',
        '开启预测',
        '开启后，AI将根据当前节点推荐下一步操作',
        (e) => {
            // 事件处理逻辑主要在 initPredictionSwitch 中绑定
        }
    );
    
    // 恢复预测开关状态
    if (window.isPredictionEnabled) {
        const input = predictionControl.querySelector('input');
        if (input) input.checked = true;
    }

    bottomControls.appendChild(predictionControl);

    // 2. 添加功能块开关 (Function Block Control)
    console.log("Adding function block control to toolbox...");
    const functionBlockControl = createToggleControl(
        'function-block-toggle',
        '功能块模式',
        '开启后，AI将自动分析工作流并进行功能分组',
        async (e) => {
            const enabled = e.target.checked;
            const loader = document.getElementById('function-block-loader');
            
            console.log('Function Block Toggle clicked, new state:', enabled);
            
            if (loader) loader.style.display = 'block';
            
            try {
                if (window.FunctionBlocks) {
                    await window.FunctionBlocks.toggle(enabled);
                    // 如果功能块模式被开启，则关闭预测模式
                    if (enabled) {
                        const predictionSwitch = document.getElementById('prediction-switch');
                        if (predictionSwitch && predictionSwitch.checked) {
                            predictionSwitch.checked = false;
                            // 手动触发change事件以确保UI和逻辑状态同步
                            predictionSwitch.dispatchEvent(new Event('change'));
                        }
                    }
                } else {
                    console.error('FunctionBlocks模块未加载');
                    alert('功能块模块未加载，请刷新页面重试');
                    e.target.checked = !enabled; // Revert switch
                }
            } catch (error) {
                console.error('Error toggling function blocks:', error);
                alert('切换功能块模式失败，请查看控制台日志');
                e.target.checked = !enabled; // Revert switch
            } finally {
                if (loader) loader.style.display = 'none';
            }
        }
    );
    // 检查初始状态
    setTimeout(() => {
        const fbSwitch = document.getElementById('function-block-toggle');
        if (fbSwitch && window.FunctionBlocks && window.FunctionBlocks.isEnabled()) {
            fbSwitch.checked = true;
        }
    }, 0);
    
    bottomControls.appendChild(functionBlockControl);

    // 将底部控制区域添加到工具箱
    toolboxContainer.appendChild(bottomControls);
    
    console.log("New sidebar initialized.");

    // Add event listener for the prediction switch
    initPredictionSwitch();

    // 在工具箱完全初始化后，加载持久化的推荐工具
    try {
        const response = await fetch('/load_recommended_tools');
        if (response.ok) {
            const data = await response.json();
            if (data && data.tool_names && data.tool_names.length > 0) {
                console.log('Loaded last recommended tools:', data.tool_names);
                updateRecommendedTools(data.tool_names);
            }
        }
    } catch (error) {
        console.error('Error loading last recommended tools:', error);
    }
}

function toggleSidebarCollapse() {
    const sidebar = document.getElementById('toolbox-container');
    const mainContainer = document.getElementById('main-container');
    sidebar.classList.toggle('collapsed');
    mainContainer.classList.toggle('sidebar-collapsed');

    const collapseBtn = sidebar.querySelector('.collapse-btn');
    if (sidebar.classList.contains('collapsed')) {
        collapseBtn.title = 'Expand Sidebar';
        collapseBtn.innerHTML = '<i class="fas fa-panel-left"></i>';
    } else {
        collapseBtn.title = 'Collapse Sidebar';
        collapseBtn.innerHTML = '<i class="fas fa-panel-left-close"></i>';
    }
}

/**
 * Recursively calculates the total visible height of a content container's children.
 * This is necessary because scrollHeight includes the height of all content,
 * even within collapsed sub-items. We only want the height of what's currently expanded.
 * @param {HTMLElement} contentElement The .sidebar-level-content element.
 * @returns {number} The total visible height in pixels.
 */
function calculateVisibleHeight(contentElement) {
    let totalHeight = 0;
    Array.from(contentElement.children).forEach(child => {
        // Consider only children that are not hidden by the search filter.
        if (child.style.display === 'none') {
            return;
        }

        // If the child is a subcategory, its height is its title + its content (if expanded).
        if (child.classList.contains('sidebar-subcategory')) {
            const subcategoryTitle = child.querySelector('.sidebar-level2-title');
            const subcategoryContent = child.querySelector('.sidebar-level-content');
            
            if (subcategoryTitle) {
                totalHeight += subcategoryTitle.offsetHeight;
            }
            
            // If the subcategory is expanded, add its content's height recursively.
            if (subcategoryTitle && subcategoryTitle.classList.contains('expanded') && subcategoryContent) {
                totalHeight += calculateVisibleHeight(subcategoryContent);
            }
        } else {
            // If it's a draggable item, just add its own height.
            totalHeight += child.offsetHeight;
        }
    });
    return totalHeight;
}

function toggleLevel(button) {
    const content = button.nextElementSibling;
    const icon = button.querySelector('i');
    
    button.classList.toggle('expanded');
    
    if (button.classList.contains('expanded')) {
        icon.classList.replace('fa-chevron-right', 'fa-chevron-down');
        // Use a timeout to allow the DOM to update before calculating height, ensuring smooth animation.
        setTimeout(() => {
            content.style.maxHeight = calculateVisibleHeight(content) + "px";
        }, 0);
    } else {
        content.style.maxHeight = '0px';
        icon.classList.replace('fa-chevron-down', 'fa-chevron-right');
    }

    // Recursively update parent's maxHeight if it's expanded
    let parentEl = button.parentElement; // e.g., .sidebar-subcategory
    
    // Use timeout to wait for child animation to be reflected in height calculations
    setTimeout(() => {
        while (parentEl) {
            const parentContent = parentEl.closest('.sidebar-level-content');
            if (parentContent && parentContent.style.maxHeight !== '0px' && parentContent.style.maxHeight !== '') {
                parentContent.style.maxHeight = calculateVisibleHeight(parentContent) + 'px';
                parentEl = parentContent.parentElement; // Move up to the container of the content (e.g., .sidebar-category)
            } else {
                parentEl = null; // Stop if no expandable parent is found
            }
        }
    }, 150); // CSS transition is 150ms
}
// 创建单个工具项
function createToolItem(item) {
    const toolItem = document.createElement('div');
    toolItem.className = 'sidebar-draggable-item';
    toolItem.draggable = true;
    toolItem.dataset.toolId = item.name;

    const displayName = item.name_zh || item.name;
    const displayDescription = item.description_zh || item.description;

    const button = document.createElement('button');
    button.className = 'sidebar-action-button';
    button.innerHTML = `<span class="truncate">${displayName}</span>`;
    button.title = displayDescription;
    
    toolItem.appendChild(button);

    toolItem.addEventListener('dragstart', (e) => {
        const dragToken = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        e.dataTransfer.setData('application/json', JSON.stringify(item));
        e.dataTransfer.setData('application/x-workflow-tool', 'true');
        e.dataTransfer.setData('application/x-workflow-drag-token', dragToken);
        e.dataTransfer.setData('text/plain', displayName);
        e.dataTransfer.effectAllowed = 'copy';
        toolItem.classList.add('dragging');
    });

    toolItem.addEventListener('dragend', () => {
        toolItem.classList.remove('dragging');
    });

    return toolItem;
}


// 设置拖拽功能
function setupDrag(element) {
    element.setAttribute('draggable', 'true');
    
    element.addEventListener('dragstart', function(event) {
        // 存储被拖拽的组件类型和模板
        const data = {
            type: this.dataset.type,
            template: JSON.parse(this.dataset.template)
        };
        
        event.dataTransfer.setData('text/plain', JSON.stringify(data));
        event.dataTransfer.effectAllowed = 'copy';
        
        // 设置拖拽时的视觉效果
        this.classList.add('dragging');
    });
    
    element.addEventListener('dragend', function() {
        this.classList.remove('dragging');
    });
}

// 处理画布的拖拽放置功能
function setupDropZone() {
    const canvas = document.getElementById('workflow-canvas');
    if (!canvas || canvas.dataset.dropzoneBound === 'true') {
        return;
    }
    canvas.dataset.dropzoneBound = 'true';
    const container = document.getElementById('workflow-container');
    if (container) {
        container.dataset.modernDropzone = 'true';
    }
    let lastDropToken = null;
    let lastDropAt = 0;
    
    canvas.addEventListener('dragover', function(event) {
        event.stopPropagation();
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
    });
    
    canvas.addEventListener('drop', function(event) {
        event.stopPropagation();
        event.preventDefault();
        const types = Array.from(event.dataTransfer.types || []);
        if (!types.includes('application/json')) {
            return;
        }
        const dragToken = event.dataTransfer.getData('application/x-workflow-drag-token');
        const now = Date.now();
        if (dragToken && dragToken === lastDropToken && now - lastDropAt < 800) {
            return;
        }
        lastDropToken = dragToken;
        lastDropAt = now;
        
        // 获取拖放的位置（相对于画布）
        const canvasRect = canvas.getBoundingClientRect();
        const dropX = event.clientX - canvasRect.left;
        const dropY = event.clientY - canvasRect.top;
        
        // 解析拖拽的数据
        try {
            const item = JSON.parse(event.dataTransfer.getData('application/json'));
            
            // 调用主模块中的函数创建新节点
            createNewNodeFromTemplate(item, dropX, dropY);
        } catch (error) {
            console.error('放置组件时出错:', error);
        }
    });
}

// 创建新节点的函数（这个函数将被workflow_new.js中的代码调用）
function createNewNodeFromTemplate(template, x, y) {
    // 从全局作用域获取工作流相关函数和变量
    if (typeof addNewNodeToWorkflow !== 'function') {
        console.error('无法找到添加节点的函数，请确保已正确加载workflow_new.js');
        return;
    }
    
    // 调用workflow_new.js中的函数添加节点
    addNewNodeToWorkflow(template, x, y);
}

function filterToolboxItems(event) {
    const searchTerm = event.target.value.toLowerCase();
    const allItems = document.querySelectorAll('.sidebar-draggable-item');
    const allSubcategories = document.querySelectorAll('.sidebar-subcategory');
    const allCategories = document.querySelectorAll('.sidebar-category');

    // Reset all displays and collapse all levels first
    allItems.forEach(item => item.style.display = '');
    allSubcategories.forEach(sub => sub.style.display = '');
    allCategories.forEach(cat => cat.style.display = '');
    document.querySelectorAll('.sidebar-level-content').forEach(c => c.style.maxHeight = '0px');
    document.querySelectorAll('.sidebar-level1-title, .sidebar-level2-title').forEach(t => {
        t.classList.remove('expanded');
        t.querySelector('i').classList.replace('fa-chevron-down', 'fa-chevron-right');
    });

    if (!searchTerm) {
        // If search is cleared, we just keep everything collapsed.
        return;
    }

    // Show only matching items
    allItems.forEach(item => {
        const name = item.querySelector('.truncate').textContent.toLowerCase();
        const isVisible = name.includes(searchTerm);
        item.style.display = isVisible ? '' : 'none';
    });

    // Expand parents of visible items
    allCategories.forEach(cat => {
        let isCategoryVisible = false;
        const subcategories = cat.querySelectorAll('.sidebar-subcategory');
        
        subcategories.forEach(sub => {
            const hasVisibleItems = Array.from(sub.querySelectorAll('.sidebar-draggable-item')).some(item => item.style.display !== 'none');
            
            if (hasVisibleItems) {
                sub.style.display = '';
                isCategoryVisible = true;
                const subTitle = sub.querySelector('.sidebar-level2-title');
                const subContent = sub.querySelector('.level3-container');
                
                // Force expand subcategory
                if (!subTitle.classList.contains('expanded')) {
                    subTitle.classList.add('expanded');
                    subTitle.querySelector('i').classList.replace('fa-chevron-right', 'fa-chevron-down');
                }
                // Use a timeout to allow the DOM to update before calculating height
                setTimeout(() => {
                    subContent.style.maxHeight = calculateVisibleHeight(subContent) + 'px';
                }, 0);
            } else {
                sub.style.display = 'none';
            }
        });

        if (isCategoryVisible) {
            cat.style.display = '';
            const catTitle = cat.querySelector('.sidebar-level1-title');
            const catContent = cat.querySelector('.level2-container');
            
            // Force expand category
            if (!catTitle.classList.contains('expanded')) {
                catTitle.classList.add('expanded');
                catTitle.querySelector('i').classList.replace('fa-chevron-right', 'fa-chevron-down');
            }
            // Use a timeout to allow the DOM to update before calculating height
            setTimeout(() => {
                catContent.style.maxHeight = calculateVisibleHeight(catContent) + 'px';
            }, 0);
        } else {
            cat.style.display = 'none';
        }
    });
}

// 导出模块初始化函数
window.initToolbox = initToolbox;
window.setupDropZone = setupDropZone;

/**
 * 更新工具箱中的“推荐工具”部分
 * @param {string[]} toolNames - 推荐工具的名称数组 (e.g., ["is.workflow.actions.text.split", ...])
 */
function updateRecommendedTools(toolNames) {
    const itemsContainer = document.querySelector('.sidebar-items-container');
    if (!itemsContainer) {
        console.error("Toolbox items container not found.");
        return;
    }

    let recommendedCategory = document.getElementById('recommended-tools-category');

    // 如果没有推荐工具，则移除该类别并返回
    if (!toolNames || toolNames.length === 0) {
        if (recommendedCategory) {
            recommendedCategory.remove();
        }
        return;
    }

    // 如果推荐类别不存在，则创建它
    if (!recommendedCategory) {
        recommendedCategory = document.createElement('div');
        recommendedCategory.className = 'sidebar-category';
        recommendedCategory.id = 'recommended-tools-category';

        const categoryTitle = document.createElement('button');
        categoryTitle.className = 'sidebar-level1-title'; // 默认不展开
        categoryTitle.innerHTML = `
            <i class="fas fa-chevron-right"></i>
            <span class="category-icon"><i class="fas fa-star"></i></span>
            <span class="truncate">Recommended Tools</span>
        `;
        categoryTitle.onclick = (e) => toggleLevel(e.currentTarget);
        recommendedCategory.appendChild(categoryTitle);

        const categoryContent = document.createElement('div');
        categoryContent.className = 'sidebar-level-content level2-container';
        recommendedCategory.appendChild(categoryContent);

        itemsContainer.prepend(recommendedCategory);
    }

    const categoryContent = recommendedCategory.querySelector('.level2-container');
    categoryContent.innerHTML = ''; // 清空现有工具

    // 根据名称查找完整的工具对象并创建UI元素
    const recommendedToolObjects = toolNames
        .map(name => window.toolboxItems.find(item => item.template.tool.name === name))
        .filter(item => item); // 过滤掉未找到的项

    if (recommendedToolObjects.length > 0) {
        // 为了保持UI结构一致，我们仍然创建一个子类别容器
        const subcategoryDiv = document.createElement('div');
        subcategoryDiv.className = 'sidebar-subcategory'; // 视觉上没有标题，但结构上存在

        const subcategoryContent = document.createElement('div');
        // 注意：这里我们不创建 level3-container，因为推荐工具直接显示
        // 为了简单起见，直接将工具项附加到 categoryContent
        
        recommendedToolObjects.forEach(item => {
            const toolItem = createToolItem(item);
            categoryContent.appendChild(toolItem); // 直接添加到二级容器
        });

        // 默认展开推荐工具类别
        const titleButton = recommendedCategory.querySelector('.sidebar-level1-title');
        if (!titleButton.classList.contains('expanded')) {
            // 使用 toggleLevel 来正确处理展开和高度计算
            toggleLevel(titleButton);
        } else {
            // 如果已经展开，只需重新计算高度
            setTimeout(() => {
                categoryContent.style.maxHeight = calculateVisibleHeight(categoryContent) + "px";
            }, 0);
        }
    }
}

// 将函数挂载到 window 对象，以便 ai_chat.js 可以调用
window.updateRecommendedTools = updateRecommendedTools;

/**
 * 创建通用的切换控制组件
 * @param {string} id - 开关的ID
 * @param {string} labelText - 显示的文本
 * @param {string} hintText - 提示文本（可选）
 * @param {Function} onChange - 状态改变时的回调函数
 */
function createToggleControl(id, labelText, hintText, onChange) {
    const controlDiv = document.createElement('div');
    controlDiv.className = 'function-block-control'; // 复用现有的类名以保持一致性

    // 左侧：标签和提示图标
    const label = document.createElement('div');
    label.className = 'function-block-control-label';

    const textSpan = document.createElement('span');
    textSpan.textContent = labelText;
    label.appendChild(textSpan);

    if (hintText) {
        const hintIcon = document.createElement('i');
        hintIcon.className = 'fas fa-question-circle function-block-hint-icon';
        hintIcon.title = hintText;
        label.appendChild(hintIcon);
    }

    // 右侧容器：加载动画和开关
    const rightContainer = document.createElement('div');
    rightContainer.style.display = 'flex';
    rightContainer.style.alignItems = 'center';
    rightContainer.style.gap = '8px'; // 开关和loader之间的间距
    rightContainer.style.marginLeft = 'auto'; // 确保推到最右侧

    // 加载动画 (Loader)
    const loader = document.createElement('div');
    loader.className = 'loader';
    // 根据 ID 区分 loader ID
    loader.id = id === 'prediction-switch' ? 'prediction-loader' : 'function-block-loader';
    loader.style.cssText = 'width: 16px; height: 16px; border-width: 2px; display: none;'; // 默认隐藏
    rightContainer.appendChild(loader);

    // 开关组件
    const toggleContainer = document.createElement('label');
    toggleContainer.className = 'toggle-switch';
    toggleContainer.style.cssText = 'position: relative; display: inline-block; width: 40px; height: 20px; cursor: pointer; margin: 0;';

    const toggleInput = document.createElement('input');
    toggleInput.type = 'checkbox';
    toggleInput.id = id;
    toggleInput.style.cssText = 'opacity: 0; width: 0; height: 0; position: absolute;';

    const toggleSlider = document.createElement('span');
    toggleSlider.className = 'toggle-slider';

    toggleInput.addEventListener('change', onChange);

    toggleContainer.appendChild(toggleInput);
    toggleContainer.appendChild(toggleSlider);
    rightContainer.appendChild(toggleContainer);

    // 组装到主容器
    controlDiv.appendChild(label);
    controlDiv.appendChild(rightContainer);

    return controlDiv;
}

/**
 * Initializes the prediction switch functionality.
 */
function initPredictionSwitch() {
    const switchInput = document.getElementById('prediction-switch');
    if (!switchInput) {
        console.error('Prediction switch not found!');
        return;
    }

    // Global variable to store current predictions
    if (!window.currentPredictions) {
        window.currentPredictions = [];
    }

    // 定义预测逻辑函数，以便复用
    const runPrediction = async (isChecked) => {
        console.log('[DEBUG] Running prediction logic. Checked:', isChecked);
        const loader = document.getElementById('prediction-loader');
        
        // 更新全局状态
        window.isPredictionEnabled = isChecked;

        if (isChecked) {
            if (loader) loader.style.display = 'block';
            try {
                const currentWorkflow = window.getWorkflowData();
                console.log('[DEBUG] Current workflow data for prediction:', JSON.stringify(currentWorkflow, null, 2));

                if (!currentWorkflow || !currentWorkflow.nodes || Object.keys(currentWorkflow.nodes).length <= 1) {
                    console.log('[DEBUG] Workflow is empty or contains only a start node. No prediction will be made.');
                    if (window.workflowRenderer && typeof window.workflowRenderer.clearPredictedNodes === 'function') {
                         window.workflowRenderer.clearPredictedNodes();
                    }
                    window.currentPredictions = [];
                    return;
                }

                const predictedToolNames = await getPredictedNextTools(currentWorkflow);
                console.log('[DEBUG] Received predicted tool names from backend:', predictedToolNames);
                
                if (predictedToolNames && predictedToolNames.length > 0) {
                    const predictedTools = predictedToolNames
                        .map(name => {
                            // Find tool in the comprehensive list by its identifier
                            const tool = window.allToolboxItems.find(item => item.template.tool.name === name);
                            if (!tool) {
                                console.warn(`[DEBUG] Predicted tool with identifier "${name}" not found in allToolboxItems.`);
                                return null;
                            }
                            // The renderer and addNewNodeToWorkflow expect the full tool object (template, etc.)
                            // But we ensure it has the name properties at top level for the renderer to use
                            return tool;
                        })
                        .filter(item => item); // Filter out nulls
                    
                    console.log('[DEBUG] Found full tool objects for rendering:', predictedTools);
                    
                    // Store predictions
                    window.currentPredictions = predictedTools;

                    if (window.workflowRenderer && typeof window.workflowRenderer.renderPredictedNodes === 'function') {
                        console.log('[DEBUG] Calling window.workflowRenderer.renderPredictedNodes...');
                        window.workflowRenderer.renderPredictedNodes(predictedTools);
                    } else {
                        console.error('[DEBUG] FATAL: renderPredictedNodes function not found on window.workflowRenderer.');
                    }
                } else {
                    console.log('[DEBUG] No predictions returned or predictions array is empty. Clearing any existing predictions.');
                    if (window.workflowRenderer && typeof window.workflowRenderer.clearPredictedNodes === 'function') {
                        window.workflowRenderer.clearPredictedNodes();
                    }
                    window.currentPredictions = [];
                }
            } catch (error) {
                console.error('[DEBUG] Error during prediction or rendering process:', error);
            } finally {
                if (loader) loader.style.display = 'none';
                console.log('[DEBUG] Prediction process finished.');
            }
        } else {
            console.log('[DEBUG] Clearing predicted nodes because switch is off.');
            if (window.workflowRenderer && typeof window.workflowRenderer.clearPredictedNodes === 'function') {
                window.workflowRenderer.clearPredictedNodes();
            } else {
                console.error('[DEBUG] FATAL: clearPredictedNodes function not found on window.workflowRenderer.');
            }
            window.currentPredictions = [];
        }
    };

    switchInput.addEventListener('change', (event) => {
        runPrediction(event.target.checked);
    });

    // 如果初始化时开关已经是开启状态（恢复状态），则执行一次预测
    if (switchInput.checked) {
        runPrediction(true);
    }
}

/**
 * 刷新预测节点显示
 * 如果预测开关开启且有缓存的预测数据，则重新渲染
 */
window.refreshPredictions = function() {
    const switchInput = document.getElementById('prediction-switch');
    if (switchInput && switchInput.checked && window.currentPredictions && window.currentPredictions.length > 0) {
        console.log('[DEBUG] Refreshing predictions...');
        if (window.workflowRenderer && typeof window.workflowRenderer.renderPredictedNodes === 'function') {
            window.workflowRenderer.renderPredictedNodes(window.currentPredictions);
        }
    }
};


/**
 * Finds all leaf nodes in the current workflow.
 * A leaf node is a node that has no outgoing connections (next, branches, etc.).
 * @returns {Array<Object>} An array of leaf node objects from the nodeMap.
 */
function findLeafNodes() {
    console.log("[DEBUG] findLeafNodes (in toolbox.js) called.");
    if (!window.nodeMap || Object.keys(window.nodeMap).length === 0) {
        console.log("[DEBUG] No nodeMap or it's empty.");
        return [];
    }

    const leafNodes = [];
    const nodeIds = Object.keys(window.nodeMap);
    console.log(`[DEBUG] Checking ${nodeIds.length} nodes.`);

    for (const nodeId of nodeIds) {
        const node = window.nodeMap[nodeId];
        let isLeaf = true;
        let reason = "is a potential leaf";

        // Check for any outgoing connections
        if (node.next) {
            isLeaf = false;
            reason = `has next: ${node.next}`;
        } else if (node.type === 'condition' && (node.true_branch || node.false_branch)) {
            isLeaf = false;
            reason = `is condition with branches`;
        } else if (node.type === 'parallel' && node.branches && node.branches.length > 0) {
            isLeaf = false;
            reason = `is parallel with branches`;
        } else if (node.type === 'loop' && (node.next_in_loop || node.next_after_loop)) {
            isLeaf = false;
            reason = `is loop with next`;
        }
        
        // An end node is always a leaf.
        if (node.type === 'end') {
            isLeaf = true;
            reason = "is an end node";
        }

        console.log(`[DEBUG] Node ${node.id} (${node.name}): isLeaf = ${isLeaf}. Reason: ${reason}`);

        if (isLeaf) {
            leafNodes.push(node);
        }
    }
    
    console.log(`[DEBUG] Found ${leafNodes.length} leaf nodes.`);
    
    if (leafNodes.length === 0 && nodeIds.length > 0) {
        const lastNodeId = nodeIds.reduce((a, b) => {
            const idA = parseInt(a.split('_')[1] || 0);
            const idB = parseInt(b.split('_')[1] || 0);
            return idA > idB ? a : b;
        });
        if (window.nodeMap[lastNodeId]) {
            console.warn("[DEBUG] No leaf nodes found, falling back to the node with the highest ID: " + lastNodeId);
            return [window.nodeMap[lastNodeId]];
        }
    }

    return leafNodes;
}


/**
 * Fetches next tool predictions from the backend.
 * @param {object} workflowData The current workflow data.
 * @returns {Promise<string[]>} A promise that resolves to an array of predicted tool names.
 */
async function getPredictedNextTools(workflowData) {
    console.log('[DEBUG] getPredictedNextTools called with workflow:', workflowData);
    
    // Find the last node to send its name for context
    const leafNodes = findLeafNodes();
    if (leafNodes.length === 0) {
        console.warn('[DEBUG] No leaf nodes found, cannot get prediction.');
        return [];
    }
    const lastNode = leafNodes[0];
    const lastNodeName = lastNode.tool ? lastNode.tool.name : lastNode.name;
    console.log(`[DEBUG] Identified last node for prediction: '${lastNodeName}' (ID: ${lastNode.id})`);

    try {
        const response = await fetch('/predict_next_step', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                last_node_name: lastNodeName,
                workflow_data: workflowData,
            }),
        });

        console.log('[DEBUG] Received response from /predict_next_step, status:', response.status);

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`[DEBUG] Prediction request failed with status ${response.status}:`, errorText);
            throw new Error(`Network response was not ok: ${errorText}`);
        }

        const data = await response.json();
        console.log('[DEBUG] Parsed prediction response JSON:', data);

        if (data.error) {
            throw new Error(data.error);
        }

        return data.predictions || [];
    } catch (error) {
        console.error('[DEBUG] Failed to fetch predictions:', error);
        return []; // Return empty array on failure
    }
}
