
let toolboxItems = [
  {
    "type": "task",
    "name": "普通组件",
    "icon": "⚙️",
    "description": "执行单个任务的基本组件",
    "category": "task",
    "subcategory": "basic",
    "template": {
      "tool": {
        "name": "new_task",
        "params": {
          "param1": "",
          "param2": ""
        },
        "outputs": ["task_result"]
      }
    },
    "name_en": "Basic Task",
    "name_zh": "普通组件",
    "description_en": "Execute a single basic task",
    "description_zh": "执行单个任务的基本组件"
  },
  {
    "type": "condition",
    "name": "条件组件",
    "icon": "🔄",
    "description": "根据条件选择不同分支的组件",
    "category": "control",
    "subcategory": "flow",
    "template": {
      "true_branch": null,
      "false_branch": null,
      "tool": {
        "name": "condition_check",
        "params": {
          "condition_type": "comparison",
          "left_operand": "",
          "operator": "==",
          "right_operand": ""
        },
        "outputs": []
      }
    },
    "name_en": "Condition",
    "name_zh": "条件组件",
    "description_en": "Select different branches based on conditions",
    "description_zh": "根据条件选择不同分支的组件"
  },
  {
    "type": "loop",
    "name": "循环组件",
    "icon": "🔄",
    "description": "循环执行特定次数的组件",
    "category": "control",
    "subcategory": "flow",
    "template": {
      "next": null,
      "tool": {
        "name": "loop_control",
        "params": {
          "loop_type": "count",
          "init": "i = 0",
          "condition": "i < 10",
          "increment": "i += 1",
          "loop_var": "i"
        },
        "outputs": []
      }
    },
    "name_en": "Loop",
    "name_zh": "循环组件",
    "description_en": "Execute a specific number of iterations",
    "description_zh": "循环执行特定次数的组件"
  },
  {
    "type": "parallel",
    "name": "并行组件",
    "icon": "🔄",
    "description": "同时执行多个分支的组件",
    "category": "control",
    "subcategory": "flow",
    "template": {
      "branches": [],
      "join": null,
      "tool": {
        "name": "parallel_executor",
        "params": {
          "max_threads": "2",
          "timeout": "30",
          "fail_fast": "true"
        },
        "outputs": []
      }
    },
    "name_en": "Parallel",
    "name_zh": "并行组件",
    "description_en": "Execute multiple branches simultaneously",
    "description_zh": "同时执行多个分支的组件"
  },
  {
    "type": "start",
    "name": "开始组件",
    "icon": "▶️",
    "description": "工作流的起始节点",
    "category": "control",
    "subcategory": "endpoint",
    "template": {
      "next": null,
      "tool": {
        "name": "workflow_start",
        "params": {},
        "outputs": []
      }
    },
    "name_en": "Start",
    "name_zh": "开始组件",
    "description_en": "Starting node of the workflow",
    "description_zh": "工作流的起始节点"
  },
  {
    "type": "end",
    "name": "结束组件",
    "icon": "⏹️",
    "description": "工作流的结束节点",
    "category": "control",
    "subcategory": "endpoint",
    "template": {
      "tool": {
        "name": "workflow_cleanup",
        "params": {
          "log_execution": "true",
          "delete_temp_files": "true"
        },
        "outputs": []
      }
    },
    "name_en": "End",
    "name_zh": "结束组件",
    "description_en": "Ending node of the workflow",
    "description_zh": "工作流的结束节点"
  },

  {
    "type": "task",
    "name": "Add Comment",
    "icon": "🖱️",
    "description": "Add a comment for explanation, does nothing when run.",
    "category": "development_api(开发与api)",
    "subcategory": "interaction(交互)",
    "template": {
      "tool": {
        "name": "is.workflow.actions.comment",
        "params": {
          "WFCommentActionText": {
            "description": "注释内容，用于描述当前快捷指令动作或流程的作用",
            "is_optional": false,
            "optional_reason": "",
            "format": "字符串类型，可包含普通文本、变量引用（如前序动作输出）、系统输入等",
            "examples": [
              "此步骤将获取当前天气信息并格式化显示。",
              "从剪贴板读取数据并进行解析处理。",
              "提醒：请确认网络连接正常以避免请求失败。"
            ]
          }
        },
        "outputs": []
      }
    },
    "name_en": "Add Comment",
    "name_zh": "添加注释",
    "description_en": "Add a comment for explanation, does nothing when run.",
    "description_zh": "添加注释说明，运行时无操作。"
  },
  {
    "type": "task",
    "name": "URL Pass",
    "icon": "🌐",
    "description": "Passes a specified URL to the next action",
    "category": "development_api(开发与api)",
    "subcategory": "network_connectivity(网络与连接)",
    "template": {
      "tool": {
        "name": "is.workflow.actions.url",
        "params": {
          "WFURLActionURL": {
            "description": "URL参数，表示要传递的网址。可以是纯字符串、变量引用或字典属性提取组合而成。",
            "is_optional": false,
            "optional_reason": "",
            "format": "对象类型，结构为{Value: {string: String, attachmentsByRange: Dict}}, 其中attachmentsByRange可包含VariableName（变量名）、Type（类型）、OutputName（前序输出名）以及Aggrandizements（属性提取）等字段。",
            "examples": [
              {
                "Value": {
                  "string": "https://example.com",
                  "attachmentsByRange": {}
                }
              },
              {
                "Value": {
                  "string": "￼",
                  "attachmentsByRange": {
                    "{0, 1}": {
                      "VariableName": "base_url",
                      "Type": "Variable"
                    }
                  }
                }
              },
              {
                "Value": {
                  "string": "￼",
                  "attachmentsByRange": {
                    "{0, 1}": {
                      "OutputName": "previous_url",
                      "Type": "ActionOutput"
                    },
                    "{1, 1}": {
                      "VariableName": "params",
                      "Type": "Variable",
                      "Aggrandizements": [
                        {
                          "Type": "WFDictionaryValueVariableAggrandizement",
                          "DictionaryKey": "query"
                        }
                      ]
                    }
                  }
                }
              }
            ]
          },
          "CustomOutputName": {
            "description": "自定义输出变量名，用于在后续动作中引用此动作的输出。",
            "is_optional": true,
            "optional_reason": "若不指定，则使用系统默认命名。",
            "format": "字符串类型，建议使用蛇形命名法（snake_case）以兼容Python风格。",
            "examples": [
              "url_output",
              "constructed_link",
              "dynamic_url"
            ]
          }
        },
        "outputs": [
          "url_output",
          "constructed_link",
          "dynamic_url"
        ]
      }
    },
    "name_en": "URL Pass",
    "name_zh": "网址传递",
    "description_en": "Passes a specified URL to the next action",
    "description_zh": "将指定网址传递给下一个操作"
  },
  {
    "type": "task",
    "name": "Open URL",
    "icon": "🌐",
    "description": "Open a specified URL in Safari",
    "category": "development_api(开发与api)",
    "subcategory": "network_connectivity(网络与连接)",
    "template": {
      "tool": {
        "name": "is.workflow.actions.openurl",
        "params": {
          "WFInput": {
            "description": "要打开的URL地址",
            "is_optional": false,
            "optional_reason": "",
            "format": "字符串类型，可以是直接输入的URL，也可以引用前序动作输出的变量（通过ActionOutput结构），支持拼接和动态内容。",
            "examples": [
              "https://www.example.com",
              "https://search.query?term={query}",
              "{previous_output_url}"
            ]
          }
        },
        "outputs": []
      }
    },
    "name_en": "Open URL",
    "name_zh": "打开网址",
    "description_en": "Open a specified URL in Safari",
    "description_zh": "在Safari中打开指定的网址"
  },
  {
    "type": "task",
    "name": "Wake Apple TV",
    "icon": "🏠",
    "description": "Wake up a specified Apple TV",
    "category": "home_smart_devices(家庭与智能设备)",
    "subcategory": "smart_home(智能家居)",
    "template": {
      "tool": {
        "name": "com.apple.TVRemoteUIService.WakeAppleTVIntent",
        "params": {
          "device": {
            "description": "要唤醒的 Apple TV 设备对象，包含设备显示名称、发音提示和唯一标识符。",
            "is_optional": false,
            "optional_reason": "",
            "format": "字典（dict），包含 displayString（字符串）、pronunciationHint（字符串）和 identifier（字符串）三个字段。",
            "examples": [
              {
                "displayString": "Bedroom TV",
                "pronunciationHint": "Bedroom TV",
                "identifier": "1a2b3c4d5e6f"
              },
              {
                "displayString": "Office TV",
                "pronunciationHint": "Office TV",
                "identifier": "7c8d9e0f1a2b"
              },
              {
                "displayString": "Guest Room TV",
                "pronunciationHint": "Guest Room TV",
                "identifier": "3d4e5f6a7b8c"
              }
            ]
          },
          "ShowWhenRun": {
            "description": "运行时是否在界面上显示该动作。",
            "is_optional": true,
            "optional_reason": "控制用户界面行为，可选。",
            "format": "布尔值（true 或 false）",
            "examples": [
              true,
              false
            ]
          }
        },
        "outputs": []
      }
    },
    "name_en": "Wake Apple TV",
    "name_zh": "唤醒Apple TV",
    "description_en": "Wake up a specified Apple TV",
    "description_zh": "唤醒指定的Apple TV设备"
  },
  {
    "type": "task",
    "name": "Open TV App",
    "icon": "🏠",
    "description": "Open app on specified Apple TV",
    "category": "home_smart_devices(家庭与智能设备)",
    "subcategory": "smart_home(智能家居)",
    "template": {
      "tool": {
        "name": "com.apple.TVRemoteUIService.LaunchApplicationIntent",
        "params": {
          "application": {
            "description": "要启动的应用程序对象，包含应用名称和唯一标识符。",
            "is_optional": false,
            "optional_reason": "",
            "format": "Object，结构为{displayString: String, pronunciationHint: String, identifier: String}",
            "examples": [
              {
                "displayString": "Netflix",
                "pronunciationHint": "Netflix",
                "identifier": "com.netflix.Netflix"
              },
              {
                "displayString": "Disney Plus",
                "pronunciationHint": "Disney Plus",
                "identifier": "com.disney.DisneyPlus"
              },
              {
                "displayString": "Hulu",
                "pronunciationHint": "Hulu",
                "identifier": "com.hulu.plus"
              }
            ]
          },
          "device": {
            "description": "目标Apple TV设备对象，包含设备名称和唯一标识符。",
            "is_optional": false,
            "optional_reason": "",
            "format": "Object，结构为{displayString: String, pronunciationHint: String, identifier: String}",
            "examples": [
              {
                "displayString": "Bedroom TV",
                "pronunciationHint": "Bedroom TV",
                "identifier": "1234abcd5678"
              },
              {
                "displayString": "Kitchen TV",
                "pronunciationHint": "Kitchen TV",
                "identifier": "9876efgh5432"
              },
              {
                "displayString": "Office TV",
                "pronunciationHint": "Office TV",
                "identifier": "abcdef123456"
              }
            ]
          },
          "ShowWhenRun": {
            "description": "布尔值，决定快捷指令运行时是否显示该操作的界面。",
            "is_optional": true,
            "optional_reason": "默认为True，若不希望弹出界面可设为False",
            "format": "Bool",
            "enum_options": [
              true,
              false
            ],
            "examples": [
              true,
              false
            ]
          }
        },
        "outputs": [
          "apple_tv_app_launch_result",
          "tv_application_started"
        ]
      }
    },
    "name_en": "Open TV App",
    "name_zh": "打开电视应用",
    "description_en": "Open app on specified Apple TV",
    "description_zh": "在指定Apple TV上打开应用"
  },
]





const categories = [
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
        toolboxItems = await response.json();
        console.log("Successfully loaded toolbox items from tboxItem.json");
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
    
    // 添加搜索按钮
    const searchButton = document.createElement('button');
    searchButton.className = 'toolbox-search-button';
    searchButton.innerHTML = '🔍';
    searchButton.title = '搜索组件';
    
    // 将搜索按钮添加到headerContainer中
    headerContainer.appendChild(searchButton);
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
        }
    });
    
    // 关闭按钮点击事件
    closeButton.addEventListener('click', () => {
        collapseSearch();
    });
    
    // 搜索框失去焦点时收起
    searchInput.addEventListener('blur', () => {
        // 延迟收起，避免点击关闭按钮时立即收起
        setTimeout(() => {
            if (document.activeElement !== closeButton) {
                collapseSearch();
            }
        }, 100);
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
    toolboxItems.forEach(item => {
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
    console.log("New sidebar initialized.");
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
        e.dataTransfer.setData('application/json', JSON.stringify(item));
        e.dataTransfer.setData('text/plain', displayName);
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
    
    canvas.addEventListener('dragover', function(event) {
        // 允许放置
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
    });
    
    canvas.addEventListener('drop', function(event) {
        event.preventDefault();
        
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
