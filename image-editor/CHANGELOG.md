# Change Log

## #.#.#
### Changed
- images can be edited only in .jpg, .jpeg, .png and .webp: .gif, .svg, .bmp, .tiff and .ico files were overwritten with PNG data
- .webp images can be edited only in browsers that can write WebP, so not in Safari
- the editor libraries are part of the plugin and are no longer loaded from outside servers
- the editor no longer sends usage statistics to Google Analytics

### Fixed
- JPEG and WebP images are saved in their own format instead of PNG data under the old extension
- saving before the image has loaded no longer overwrites the file with an empty or the previous picture
- a save refused by the server is reported as an error

## 1.2.0
### Added
- localization for 24 more languages: Albanian (sq-AL), Arabic (ar-SA), Armenian (hy-AM), Azerbaijani (az), Bulgarian (bg), Czech (cs), Dutch (nl), English UK (en-GB), Finnish (fi), Greek (el-GR), Korean (ko-KR), Lao (lo-LA), Latvian (lv), Polish (pl), Portuguese (pt), Romanian (ro), Serbian Cyrillic (sr-Cyrl-RS), Serbian Latin (sr-Latn-RS), Sinhala (si), Slovak (sk), Slovenian (sl), Turkish (tr), Ukrainian (uk-UA), Vietnamese (vi)

### Changed
- renamed DocSpace to ONLYOFFICE Apps in user-facing text
- migrated to ONLYOFFICE Apps Plugins SDK 3.0.0: built with Vite and loaded as an ES module, requires ONLYOFFICE Apps 4.0.0 or later

## 1.1.0
### Added
- add opened file to recent files
- add localization

### Changed
- using @onlyoffice/docspace-plugin-sdk 2.1.0
- compatible with DocSpace 3.7

## 1.0.0
### Added
- first release
