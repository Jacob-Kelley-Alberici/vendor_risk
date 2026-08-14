async page => {
  const frame = page.frames().find((current) => current.url().startsWith("http://localhost:5173/"));
  if (!frame) return { loaded: false };

  const wait = (ms) => page.waitForTimeout(ms);

  async function openPage(name) {
    await frame.getByRole("button", { name: new RegExp(name, "i") }).click();
    await wait(700);
  }

  async function readHeaderMetrics(selector) {
    return frame.locator(selector).evaluate((section) => {
      const sectionRect = section.getBoundingClientRect();
      const measure = (element) =>
        element
          ? {
              top: Math.round(element.getBoundingClientRect().top - sectionRect.top),
              left: Math.round(element.getBoundingClientRect().left - sectionRect.left),
              width: Math.round(element.getBoundingClientRect().width),
              height: Math.round(element.getBoundingClientRect().height),
            }
          : null;

      return {
        heading: measure(section.querySelector("h2")),
        definitions: measure(section.querySelector("button")),
        search: measure(section.querySelector("input")),
      };
    });
  }

  async function readStickyMetrics(selector) {
    return frame.locator(selector).evaluate((node) => {
      const scroller = node;
      const headerCell = scroller.querySelector("thead th");
      const dataCell = scroller.querySelector("tbody td");
      const before = headerCell?.getBoundingClientRect();

      scroller.scrollTop = 240;
      scroller.scrollLeft = 180;

      const after = headerCell?.getBoundingClientRect();
      const dataAfter = dataCell?.getBoundingClientRect();

      return {
        headerTopBefore: before ? Math.round(before.top) : null,
        headerTopAfter: after ? Math.round(after.top) : null,
        headerLeftBefore: before ? Math.round(before.left) : null,
        headerLeftAfter: after ? Math.round(after.left) : null,
        firstCellLeftAfter: dataAfter ? Math.round(dataAfter.left) : null,
        scrollTop: scroller.scrollTop,
        scrollLeft: scroller.scrollLeft,
      };
    });
  }

  async function readPageHeaderColors() {
    return frame.locator(".page-view.active .page-header").evaluate((header) => {
      const label = header.querySelector(".page-header-copy p");
      return {
        borderBottomColor: getComputedStyle(header).borderBottomColor,
        labelColor: label ? getComputedStyle(label).color : null,
      };
    });
  }

  async function readScatterMetrics() {
    return frame.locator(".chart-panel .scatter-wrap").evaluate((node) => {
      const panel = node.closest(".chart-panel");
      const svg = node.querySelector("svg");
      const panelRect = panel?.getBoundingClientRect();
      const wrapRect = node.getBoundingClientRect();
      const svgRect = svg?.getBoundingClientRect();

      return {
        panelHeight: panelRect ? Math.round(panelRect.height) : null,
        wrapHeight: Math.round(wrapRect.height),
        svgHeight: svgRect ? Math.round(svgRect.height) : null,
        bottomGap: panelRect ? Math.round(panelRect.bottom - wrapRect.bottom) : null,
      };
    });
  }

  async function ensureTeamGroupsOpen() {
    if ((await frame.locator(".division-toggle").count()) > 0) return;
    await wait(1000);
  }

  async function readDivisionMetrics() {
    await ensureTeamGroupsOpen();
    return frame.locator(".division-toggle").first().evaluate((node) => {
      const rowRect = node.getBoundingClientRect();
      const measure = (selector) => {
        const element = node.querySelector(selector);
        return element
          ? {
              left: Math.round(element.getBoundingClientRect().left - rowRect.left),
              top: Math.round(element.getBoundingClientRect().top - rowRect.top),
              width: Math.round(element.getBoundingClientRect().width),
              height: Math.round(element.getBoundingClientRect().height),
            }
          : null;
      };

      const label = node.querySelector(".division-toggle-label");
      const count = node.querySelector(".division-toggle-count");

      return {
        checkbox: measure(".division-toggle-checkbox"),
        label: measure(".division-toggle-label"),
        count: measure(".division-toggle-count"),
        chevron: measure("svg"),
        labelColor: label ? getComputedStyle(label).color : null,
        countColor: count ? getComputedStyle(count).color : null,
        lineClamp: label ? getComputedStyle(label).webkitLineClamp : null,
        title: label?.getAttribute("title") ?? null,
      };
    });
  }

  async function readFocusToggle() {
    await openPage("Vendor Monitoring");
    const target = frame.locator('.scatter-wrap svg path[aria-label*="Vendor:"]').nth(0);
    await target.evaluate((node) => {
      node.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
    });
    await wait(250);
    const afterFirst = await frame.locator(".page-view.active .vendor-analytics-grid").getAttribute("data-focused-vendor-key");
    await target.evaluate((node) => {
      node.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
    });
    await wait(250);
    const afterSecond = await frame.locator(".page-view.active .vendor-analytics-grid").getAttribute("data-focused-vendor-key");
    return { afterFirst, afterSecond };
  }

  async function readTooltipValidation() {
    await openPage("Vendor Monitoring");
    const targets = frame.locator(".data-grid-shell .grid-hover-target");
    const count = await targets.count();

    for (let index = 0; index < Math.min(count, 8); index += 1) {
      const target = targets.nth(index);
      await target.hover();
      await wait(900);
      const tooltip = await frame.evaluate(async () => {
        const titles = Array.from(document.querySelectorAll(".vendor-tooltip .tooltip-title-cell"));
        const truncated = titles.find((node) => node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth);
        if (!truncated) return null;
        const rect = truncated.getBoundingClientRect();
        truncated.dispatchEvent(new PointerEvent("pointerenter", { bubbles: true, clientX: rect.left + 8, clientY: rect.top + 8 }));
        truncated.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true, clientX: rect.left + 8, clientY: rect.top + 8 }));
        truncated.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: rect.right - 8, clientY: rect.top + 8 }));
        await new Promise((resolve) => window.setTimeout(resolve, 200));
        const floating = document.querySelector(".floating-hover-tooltip");
        return {
          truncatedText: truncated.textContent?.trim() ?? null,
          floatingVisible: Boolean(floating),
          floatingText: floating?.textContent?.trim() ?? null,
        };
      });

      if (tooltip?.floatingVisible) return tooltip;
    }

    return { floatingVisible: false, floatingText: null, truncatedText: null };
  }

  await openPage("Vendor Monitoring");
  const vendorHeader = await readHeaderMetrics(".page-view.active .table-panel-header");
  const vendorSticky = await readStickyMetrics(".page-view.active .data-grid-shell");
  const vendorHeaderColors = await readPageHeaderColors();
  const vendorScatter = await readScatterMetrics();

  await openPage("Team Builder");
  const teamHeader = await readHeaderMetrics(".page-view.active .team-table .table-panel-header");
  const teamSticky = await readStickyMetrics(".page-view.active .team-table .vendor-grid-scroll");
  const teamHeaderColors = await readPageHeaderColors();
  const divisionRow = await readDivisionMetrics();

  const focusToggle = await readFocusToggle();
  const tooltip = await readTooltipValidation();

  return {
    vendorHeader,
    teamHeader,
    vendorSticky,
    teamSticky,
    vendorHeaderColors,
    teamHeaderColors,
    vendorScatter,
    divisionRow,
    focusToggle,
    tooltip,
  };
}
