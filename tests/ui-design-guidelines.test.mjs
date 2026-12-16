import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"

const PROJECT_ROOT = path.resolve(
  process.env.UI_AUDIT_ROOT || path.join(import.meta.dirname, "..")
)
const SRC_ROOT = path.join(PROJECT_ROOT, "src")
const STRICT_GATE = process.env.UI_WIG_STRICT === "1"

// main(f650284, Phase 03 병합 기준)에서 실측한 미해결 백로그 상한선.
// DEV-UI-DARK-001, DEV-UX-STICKY-001, DEV-DESIGN-SYS-001, DEV-WIG-POLISH-001 완료 후
// UI_WIG_STRICT=1 모드에서 모든 항목 0건 통과를 QA 수락 게이트로 사용한다.
const BASELINE_CEILINGS = {
  unmappedNeutral950: 43,
  unmappedNeutral400: 29,
  cssImportantOutsideForcedColors: 39,
  loadingWithoutEllipsis: 53,
  dualEagerHeroImages: 1,
}

function walkFiles(dir, predicate, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(fullPath, predicate, acc)
    } else if (predicate(fullPath)) {
      acc.push(fullPath)
    }
  }
  return acc
}

function relativePosix(filePath) {
  return path.relative(PROJECT_ROOT, filePath).replaceAll("\\", "/")
}

function scanLines(files, regex) {
  const hits = []
  for (const file of files) {
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/)
    lines.forEach((line, index) => {
      if (regex.test(line)) {
        hits.push(`${relativePosix(file)}:${index + 1} - ${line.trim()}`)
      }
    })
  }
  return hits
}

function readSource(relativePath) {
  const fullPath = path.join(PROJECT_ROOT, relativePath)
  return fs.existsSync(fullPath) ? fs.readFileSync(fullPath, "utf8") : null
}

function assertRatchetOrZero(t, taskId, label, hits, ceiling) {
  if (hits.length > 0) {
    t.diagnostic(
      `[${taskId}] ${label}: ${hits.length}건 발견 (상한 ${STRICT_GATE ? 0 : ceiling}건)\n` +
        hits.slice(0, 12).map((item) => `  - ${item}`).join("\n") +
        (hits.length > 12 ? `\n  ... 외 ${hits.length - 12}건` : "")
    )
  }

  if (STRICT_GATE) {
    assert.equal(
      hits.length,
      0,
      `[${taskId}] ${label} 0건이어야 하나 ${hits.length}건 남음`
    )
    return
  }

  assert.ok(
    hits.length <= ceiling,
    `[${taskId}] ${label} 회귀 감지: 기존 상한(${ceiling}건) 초과 -> 현재 ${hits.length}건`
  )
}

const tsxFiles = walkFiles(SRC_ROOT, (file) => file.endsWith(".tsx"))
const codeFiles = walkFiles(SRC_ROOT, (file) => /\.(tsx?|css)$/.test(file))
const globalsCss = readSource("src/app/globals.css") ?? ""

test("[WIG-INVARIANT] 금지 안티패턴(transition-all, div/span onClick, 확대·붙여넣기 차단)은 항상 0건이어야 한다", () => {
  const transitionAll = scanLines(codeFiles, /\btransition-all\b|transition\s*:\s*all\b/)
  const nonButtonClick = scanLines(tsxFiles, /<(?:div|span)\b[^>]*\bonClick=/)
  const zoomBlock = scanLines(codeFiles, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?:\.0)?\b/)
  const pasteBlock = scanLines(tsxFiles, /\bonPaste=\{[^}]*preventDefault/)

  assert.deepEqual(transitionAll, [], "transition-all 대신 명시적 속성을 사용해야 한다")
  assert.deepEqual(nonButtonClick, [], "div/span onClick 대신 button 또는 Link를 사용해야 한다")
  assert.deepEqual(zoomBlock, [], "사용자 확대를 차단하는 viewport 설정은 금지한다")
  assert.deepEqual(pasteBlock, [], "입력 필드 붙여넣기 차단은 금지한다")
})

test("[WIG-INVARIANT] 다크 color-scheme과 prefers-reduced-motion 규칙을 유지한다", () => {
  assert.match(globalsCss, /html\.dark\s*\{[^}]*color-scheme:\s*dark;/s)
  assert.match(globalsCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)/)
})

test("[DEV-UI-DARK-001] 다크 모드 미매핑 neutral-950/400 토큰 누수가 기준선보다 증가하지 않는다", (t) => {
  const neutral950Hits = scanLines(
    tsxFiles,
    /\b(?:bg|border|hover:border|focus:border|focus-within:border|has-checked:border|hover:text|group-hover:text)-neutral-950\b/
  )
  const neutral400Hits = scanLines(
    tsxFiles,
    /\b(?:placeholder:|disabled:)?text-neutral-400\b/
  )

  assertRatchetOrZero(
    t,
    "DEV-UI-DARK-001",
    "미매핑 neutral-950 배경·테두리·호버 클래스",
    neutral950Hits,
    BASELINE_CEILINGS.unmappedNeutral950
  )
  assertRatchetOrZero(
    t,
    "DEV-UI-DARK-001",
    "미매핑 neutral-400 텍스트·플레이스홀더 클래스",
    neutral400Hits,
    BASELINE_CEILINGS.unmappedNeutral400
  )

  if (STRICT_GATE) {
    assert.match(
      globalsCss,
      /:root\s*\{[^}]*color-scheme:\s*light;/s,
      "[DEV-UI-DARK-001] :root에 color-scheme: light 선언이 필요하다"
    )
    assert.match(
      globalsCss,
      /html\.dark\s+select\s+option|option\s*\{[^}]*background-color:/s,
      "[DEV-UI-DARK-001] 다크 모드 네이티브 select option 배경/글자색 명시가 필요하다"
    )
  }
})

test("[DEV-UX-STICKY-001] 홈·모바일 sticky 헤더 깨짐과 PortfolioNotice Escape 가로채기를 추적한다", (t) => {
  const issues = []
  if (/\.home-page\s*\{[^}]*\boverflow:\s*hidden;/s.test(globalsCss)) {
    issues.push("src/app/globals.css - .home-page overflow: hidden (sticky .site-header 깨짐 -> overflow-x: clip 필요)")
  }
  if (/@media\s*\(max-width:\s*700px\)\s*\{\s*body\s*\{[^}]*\boverflow-x:\s*hidden;/s.test(globalsCss)) {
    issues.push("src/app/globals.css - @media (max-width: 700px) body overflow-x: hidden (모바일 sticky 깨짐 -> overflow-x: clip 필요)")
  }

  const noticeSource = readSource("src/app/portfolio-notice.tsx") ?? ""
  if (/window\.addEventListener\("keydown",\s*handleEscape\)/.test(noticeSource) && !/defaultPrevented/.test(noticeSource)) {
    issues.push("src/app/portfolio-notice.tsx - window Escape 리스너가 event.defaultPrevented 확인 없이 배너 닫기 실행")
  }

  assertRatchetOrZero(t, "DEV-UX-STICKY-001", "Sticky·Escape 충돌 패턴", issues, 3)
})

test("[DEV-DESIGN-SYS-001] globals.css의 !important 남용(강제 색상 모드 제외)이 기준선보다 증가하지 않는다", (t) => {
  const lines = globalsCss.split(/\r?\n/)
  const hits = []
  let inForcedColors = false

  lines.forEach((line, index) => {
    if (/@media\s*\(forced-colors:\s*active\)/.test(line)) {
      inForcedColors = true
    }
    if (!inForcedColors && /!important\b/.test(line)) {
      hits.push(`src/app/globals.css:${index + 1} - ${line.trim()}`)
    }
  })

  assertRatchetOrZero(
    t,
    "DEV-DESIGN-SYS-001",
    "globals.css !important 사용",
    hits,
    BASELINE_CEILINGS.cssImportantOutsideForcedColors
  )
})

test("[DEV-WIG-POLISH-001] 로딩 문구 말줄임표·별점 role·히어로 LCP·입력 속성을 추적한다", (t) => {
  const loadingHits = scanLines(
    tsxFiles,
    /["`][가-힣A-Za-z0-9\s]*\s중["`]/
  )
  assertRatchetOrZero(
    t,
    "DEV-WIG-POLISH-001",
    "말줄임표(…) 누락 로딩 상태 문자열",
    loadingHits,
    BASELINE_CEILINGS.loadingWithoutEllipsis
  )

  const homeSource = readSource("src/app/page.tsx") ?? ""
  const heroEagerMatches = homeSource.match(/fetchPriority="high"/g) ?? []
  const heroIssues =
    heroEagerMatches.length > 1
      ? [`src/app/page.tsx - 라이트/다크 히어로 이미지 ${heroEagerMatches.length}장 동시 fetchPriority="high" 로드`]
      : []
  assertRatchetOrZero(
    t,
    "DEV-WIG-POLISH-001",
    "히어로 이중 우선 로드",
    heroIssues,
    BASELINE_CEILINGS.dualEagerHeroImages
  )

  const wigChecks = []
  const communitySource = readSource("src/app/products/[productId]/product-community.tsx") ?? ""
  if (/<div[^>]*aria-label=\{`평점/.test(communitySource) && !/<div[^>]*role="img"[^>]*aria-label=\{`평점/.test(communitySource)) {
    wigChecks.push("src/app/products/[productId]/product-community.tsx - 별점 div aria-label에 role=\"img\" 누락")
  }
  const layoutSource = readSource("src/app/layout.tsx") ?? ""
  if (!/themeColor/.test(layoutSource)) {
    wigChecks.push("src/app/layout.tsx - viewport.themeColor 메타데이터 누락")
  }
  if (!/preconnect/.test(layoutSource)) {
    wigChecks.push("src/app/layout.tsx - assets-coffeeprod.ttagyulab.com preconnect 누락")
  }
  const headerSource = readSource("src/components/site-header.tsx") ?? ""
  if (!/translate="no"/.test(headerSource)) {
    wigChecks.push("src/components/site-header.tsx - 브랜드 워드마크 translate=\"no\" 누락")
  }
  const loginFormSource = readSource("src/app/login/login-form.tsx") ?? ""
  if (!/spellCheck=\{false\}/.test(loginFormSource)) {
    wigChecks.push("src/app/login/login-form.tsx - 이메일 입력 spellCheck={false} 누락")
  }
  const signupFormSource = readSource("src/app/signup/signup-form.tsx") ?? ""
  if (!/spellCheck=\{false\}/.test(signupFormSource)) {
    wigChecks.push("src/app/signup/signup-form.tsx - 이메일/닉네임 입력 spellCheck={false} 누락")
  }
  const photoPreviewSource = readSource("src/components/photo-preview.tsx")
  if (photoPreviewSource && !/\bwidth=/.test(photoPreviewSource)) {
    wigChecks.push("src/components/photo-preview.tsx - <img> 명시적 width/height 누락")
  }

  assertRatchetOrZero(t, "DEV-WIG-POLISH-001", "WIG 접근성·성능·폼 세부 항목", wigChecks, 7)
})
