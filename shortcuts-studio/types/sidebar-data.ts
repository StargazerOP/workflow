export interface SidebarData {
  [category: string]: {
    [subcategory: string]: string[];
  };
}

export const sidebarData: SidebarData = {
  "Scripting": {
    "Control Flow": [
      "choosefrommenu",
      "conditional",
      "repeat.count",
      "exit",
      "repeat.each",
      "delay",
      "output"
    ],
    "No-ops": [
      "comment",
      "nothing"
    ],
    "Variables": [
      "setvariable",
      "getvariable",
      "appendvariable"
    ],
    "Notification": [
      "ask",
      "alert",
      "notification",
      "playsound",
      "vibrate"
    ],
    "Dictionaries": [
      "getvalueforkey",
      "dictionary",
      "detect.dictionary"
    ],
    "Math": [
      "math",
      "round",
      "calculateexpression"
    ],
    "Files": [
      "base64encode"
    ],
    "Lists": [
      "choosefromlist",
      "getitemfromlist",
      "list"
    ],
    "Apps": [
      "openapp"
    ],
    "Device": [
      "getdevicedetails",
      "flashlight",
      "dnd.set",
      "setbrightness",
      "bluetooth.set",
      "getbatterylevel",
      "appearance",
      "lowpowermode.set"
    ],
    "Numbers": [
      "number",
      "number.random",
      "format.number"
    ],
    "Items": [
      "setitemname",
      "count",
      "getitemtype"
    ],
    "X-Callback": [
      "urlencode"
    ],
    "Network": [
      "wifi.set",
      "getipaddress",
      "airplanemode.set",
      "getwifi",
      "cellulardata.set"
    ],
    "Shell": [
      "runsshscript"
    ],
    "System": [
      "wallpaper.set"
    ],
    "Shortcuts": [
      "getmyworkflows"
    ],
    "Measurements": [
      "measurement.create"
    ]
  },
  "Documents": {
    "Text": [
      "gettext",
      "speaktext",
      "detect.text",
      "dictatetext"
    ],
    "Previewing": [
      "showresult",
      "previewdocument"
    ],
    "Text Editing": [
      "text.replace",
      "text.split",
      "text.match",
      "text.combine",
      "text.changecase",
      "text.match.getgroup"
    ],
    "File Storage": [
      "documentpicker.save",
      "documentpicker.open",
      "file.createfolder",
      "file.select",
      "file"
    ],
    "Files": [
      "openin",
      "filter.files"
    ],
    "QR Codes": [
      "generatebarcode"
    ],
    "Rich Text": [
      "gethtmlfromrichtext",
      "getrichtextfromhtml"
    ],
    "Printing": [
      "makepdf"
    ],
    "Translation": [
      "text.translate"
    ],
    "Archives": [
      "makezip"
    ]
  },
  "Web": {
    "Safari": [
      "openurl",
      "showwebpage",
      "searchweb"
    ],
    "URLs": [
      "url",
      "detect.link"
    ],
    "Web Requests": [
      "downloadurl",
      "getwebpagecontents"
    ],
    "Web Pages": [
      "runjavascriptonwebpage"
    ],
    "RSS": [
      "rss"
    ],
    "Safari Reader": [
      "properties.articles"
    ]
  },
  "Sharing": {
    "Clipboard": [
      "setclipboard",
      "getclipboard"
    ],
    "Messaging": [
      "sendmessage",
      "sendemail"
    ],
    "System": [
      "share"
    ]
  },
  "Calendar": {
    "Dates": [
      "format.date",
      "date",
      "adjustdate",
      "gettimebetweendates"
    ],
    "Reminders": [
      "addnewreminder",
      "filter.reminders"
    ]
  },
  "Media": {
    "Photos": [
      "savetocameraroll",
      "selectphoto",
      "filter.photos"
    ],
    "Images": [
      "detect.images",
      "image.convert",
      "properties.images"
    ],
    "Image Editing": [
      "image.resize",
      "image.combine",
      "overlayimageonimage"
    ],
    "Music": [
      "playmusic"
    ],
    "Playback": [
      "pausemusic"
    ],
    "GIFs": [
      "makegif"
    ]
  },
  "Contacts": {
    "Contacts": [
      "selectcontacts",
      "contacts",
      "properties.contacts"
    ]
  },
  "Location": {
    "Maps": [
      "getdirections"
    ],
    "Routing": [
      "searchlocalbusinesses"
    ],
    "Weather": [
      "weather.currentconditions"
    ]
  }
};