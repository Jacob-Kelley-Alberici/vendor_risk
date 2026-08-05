module.exports = async page => {
  const frame = page.frames().find(f => f.url().startsWith("http://localhost:5173/"));
  if (!frame) return { loaded: false };
  await frame.getByRole("button", { name: /Team Builder/ }).click();
  await page.waitForTimeout(1000);
  if (!await frame.locator(".team-chips button").count()) {
    await frame.evaluate(() => {
      for (const button of Array.from(document.querySelectorAll(".division-toggle")).slice(0, 3)) {
        button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }
    });
    await page.waitForTimeout(250);
    await frame.evaluate(() => {
      for (const input of Array.from(document.querySelectorAll(".vendor-option input")).slice(0, 6)) {
        if (!input.checked) input.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }
    });
    await page.waitForTimeout(2000);
  }
  return await frame.evaluate(async () => {
    const targets = Array.from(document.querySelectorAll(".team-table tbody tr .grid-hover-target"));
    for (const target of targets) {
      const rect = target.getBoundingClientRect();
      target.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: rect.left + 12, clientY: rect.top + 12 }));
      await new Promise(resolve => setTimeout(resolve, 1200));
      const tooltip = document.querySelector(".vendor-tooltip");
      const alarming = tooltip?.querySelector(".alarming-row");
      if (tooltip && alarming) {
        return {
          tooltipVisible: true,
          tooltipTitle: tooltip.querySelector("header strong")?.textContent?.trim() ?? null,
          alarmingBackground: getComputedStyle(alarming).backgroundColor,
        };
      }
    }
    const tooltip = document.querySelector(".vendor-tooltip");
    return {
      tooltipVisible: !!tooltip,
      tooltipTitle: tooltip?.querySelector("header strong")?.textContent?.trim() ?? null,
      alarmingBackground: null,
    };
  });
};
