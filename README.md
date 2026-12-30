# XML Peek

[한국어](#한국어) · [English](#english)

## 한국어

XML, Android 문자열 리소스, RESX, 다국어 XML, DITA를 브라우저에서 열고 Source와 Target을 나란히 편집하는 무료 도구입니다. 파일은 서버에 업로드되지 않으며 브라우저 안에서 처리됩니다.

### 실행

[XML Peek](https://soogwon.github.io/xml-peek/)에 접속하거나 브라우저에서 로컬 [index.html](index.html)을 열고 파일을 놓거나 선택하세요. 별도 설치나 빌드가 필요 없습니다. 상단의 **한국어 / English** 버튼으로 화면 언어를 바꿀 수 있습니다. 브라우저는 선택한 언어를 기억하며, 전환해도 입력한 번역과 파일의 Source·Target 언어는 유지됩니다. 오른쪽 상단의 [지원 파일 형식](formats.html)에서 형식별 동작을 확인할 수 있습니다. 테스트 파일은 아래 샘플 링크를 참고하세요.

### 이용 안내

XML Peek은 무료입니다. 원본을 보관하고 다운로드한 사본을 사용하기 전에 확인하세요. 관련 법령이 허용하는 범위에서 개발자는 다운로드한 파일의 사용으로 발생한 손해에 대해 책임을 지지 않습니다.

### 지원 형식

| 형식 | 편집 범위와 제한 | 샘플 |
| --- | --- | --- |
| 일반 XML | 번역 가능성이 높은 요소 본문과 `title`, `tooltip`, `alt` 같은 속성을 기본 선택합니다. 체크박스로 선택을 바꿀 수 있습니다. 자동 선택은 파일 구조와 값에 따른 추정입니다. | [일반 XML](samples/sample.xml) |
| Android 문자열 XML | 일반 문자열과 배열 항목을 편집합니다. `@string/…` 참조와 `translatable="false"` 리소스는 기본 선택에서 제외합니다. `<plurals>`는 `quantity`별 행으로 표시합니다. 파일에 있는 복수형만 편집하며 언어별 복수형 규칙에 따라 항목을 추가하지 않습니다. | [Android XML](samples/sample-android.xml) |
| .NET RESX | 문자열 리소스의 `<data><value>`를 리소스 이름과 함께 표시합니다. 헤더, 메모, 숫자·바이너리 리소스는 편집 표에서 제외하고 사본에 보존합니다. 사본 확장자는 `.resx`입니다. | [RESX](samples/sample.resx) |
| 다국어 XML | 같은 부모 아래에서 이름이 같고 `lang` 또는 `xml:lang`이 다른 요소를 연결합니다. 두 언어 칸이 모두 있는 항목을 표시하고, 선택한 Target 언어의 변경만 내보냅니다. 없는 언어 칸은 추가하지 않으며, 같은 그룹에 언어 코드가 중복된 경우 연결하지 않습니다. | [다국어 XML](samples/sample-multilingual.xml) |
| DITA | 제목, 요약, 문단 등 지원하는 본문 요소를 표시합니다. `translate="no"` 문단은 제외하고, 번역 제외 인라인 내용과 코드 표식은 보존합니다. 외부 DTD를 불러오지 않으며 원래 `DOCTYPE`은 다운로드 사본에 복원합니다. 내부 DTD 선언, 외부 엔티티 해석, 맵과 연결된 파일의 일괄 편집은 지원하지 않습니다. | [DITA](samples/sample.dita) · [DOCTYPE 포함 DITA](samples/sample-doctype.dita) |

### 편집 및 다운로드

1. **번역 대상**을 확인하세요. 일반 XML에서는 상위 요소의 본문을 선택하면 그 안의 텍스트와 인라인 태그가 한 행에 표시됩니다. 속성은 별도 행에 표시됩니다. 다국어 XML에서는 Source와 Target 언어를 선택하세요.
2. **Target**에 번역을 입력하세요. 인라인 태그 표식은 빠짐없이 원래 순서대로 유지해야 합니다. 태그 표식 오류가 있으면 다운로드를 멈추고 해당 행으로 이동합니다.
3. Android의 `%1$s`, `%2$d`와 RESX의 `{0}`, `{1}` 같은 서식 인자가 빠지거나 추가되면 행에 경고가 표시됩니다. Android는 인자의 변환 형식도 비교합니다. 번호가 붙은 인자는 순서를 바꿀 수 있습니다. 서식 인자 경고는 다운로드를 막지 않습니다.
4. **번역 파일 다운로드**로 UTF-8 사본을 받으세요. 번역을 비워 둔 항목에는 원래 값이 남습니다.

### 페이지 이동과 편집 내용

- 편집 표 하단에서 페이지당 **10·25·50·100개** 행을 선택할 수 있습니다. 기본값은 **25개**입니다.
- 페이지를 이동하거나 페이지당 행 수를 바꿔도 현재 파일의 입력 내용이 유지됩니다. 다운로드에는 현재 번역 대상에 포함된 모든 페이지의 수정 내용이 반영됩니다.
- 왼쪽 상단의 **XML Peek** 이름이나 아이콘을 누르면 현재 파일이 닫히고 업로드 화면으로 돌아갑니다. 홈으로 돌아가거나 새로고침하기 전에 사본을 다운로드하세요.

---

## English

XML Peek is a free browser editor for XML, Android string resources, .NET RESX, multilingual XML and DITA. View source text and edit translations side by side. Files stay in your browser and are never uploaded to a server.

### Getting started

[Open XML Peek](https://soogwon.github.io/xml-peek/) or open [index.html](index.html) locally. Drop a file onto the page or click to select one. No installation or build is required.

Choose **English** or **한국어** in the header. Your browser remembers your choice. Switching the interface language preserves your edits and the file’s source and target languages. See [Supported file formats](formats.html) for details and sample downloads.

### Usage notice

XML Peek is free to use. Keep the original and check the downloaded copy before using it. To the extent permitted by applicable law, the developer accepts no liability for losses arising from the use of downloaded files.

### Supported formats

| Format | What you can edit | Samples |
| --- | --- | --- |
| Generic XML | XML Peek uses the file structure and values to suggest element text and attributes such as `title`, `tooltip` and `alt`. Adjust the selection with the checkboxes. | [XML](samples/sample.xml) |
| Android strings | Edit strings and array items. Automatic selection skips `@string/…` references and resources marked `translatable="false"`. Each existing `quantity` in a `<plurals>` group gets its own row. The editor does not add language-specific plural forms. | [Android XML](samples/sample-android.xml) |
| .NET RESX | Edit string values in `<data><value>` alongside their resource names. Headers, comments, numeric resources and binary resources stay out of the table and are preserved in the downloaded `.resx` copy. | [RESX](samples/sample.resx) |
| Multilingual XML | Sibling elements with the same name are paired by `lang` or `xml:lang`. Only entries with both languages appear. Only changes to the selected target language are exported. Missing languages are left untouched and groups with duplicate language codes are skipped. | [Multilingual XML](samples/sample-multilingual.xml) |
| DITA | Edit titles, summaries, paragraphs and other supported text. Paragraphs marked `translate="no"` are excluded. Protected inline content and code markers are preserved. The editor restores the original `DOCTYPE` without loading an external DTD. Internal DTD declarations, external entity resolution and batch editing of maps and linked files are unsupported. | [DITA](samples/sample.dita) · [DITA with DOCTYPE](samples/sample-doctype.dita) |

### Editing and downloading

1. Review **What to translate**. For generic XML, selecting a parent element groups its text and inline tags in one row. Attributes appear separately. For multilingual XML, select the source and target languages.
2. Enter your translation in **Target**. Keep every inline tag marker in its original order. A marker error stops the download and takes you to the affected row.
3. Check warnings for missing or extra format arguments such as Android’s `%1$s` and `%2$d` or RESX’s `{0}` and `{1}`. The editor also checks Android argument types. You can reorder numbered arguments. Format warnings allow you to continue downloading.
4. Click **Download translated XML**, **RESX** or **DITA**, depending on the file type. The UTF-8 copy retains the original values wherever translations are blank.

### Pages and unsaved edits

- Choose **10, 25, 50 or 100** rows per page below the table. The default is **25**.
- Edits stay in the current file as you change pages or page size. Downloads include edits on all pages for the items currently selected.
- Clicking the **XML Peek** logo or name closes the file and returns to the start screen. Download a copy before going home or reloading the page.
