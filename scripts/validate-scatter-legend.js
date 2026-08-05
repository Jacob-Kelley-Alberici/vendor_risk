module.exports = async page => {
  const frame = page.frames().find(f => f.url().startsWith("http://localhost:5173/"));
  if (!frame) return { loaded: false };
  await frame.getByRole("button", { name: /Vendor Monitoring/ }).click();
  await page.waitForTimeout(500);
  await frame.getByRole("button", { name: "Project View" }).click();
  await page.waitForTimeout(1200);
  return await frame.evaluate(() => {
    const chart = document.querySelector(".chart-panel");
    const text = chart?.textContent ?? "";
    const legendNodes = document.querySelectorAll(".scatter-wrap .mark-group.role-legend, .scatter-wrap .role-legend, .scatter-wrap [aria-label='legend'], .scatter-wrap [aria-roledescription='legend'], .scatter-wrap g[role='legend']").length;
    const contractMillionText = /1,000,000|2,000,000|3,000,000|4,000,000/.test(text);
    return {
      legendNodes,
      contractMillionText,
      chartTextSample: text.slice(0, 220),
    };
  });
};
