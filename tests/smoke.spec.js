// @ts-check
// Behavior scenarios for the silverboom.dev project-directory page,
// exercised through the rendered DOM the way a visitor drives it.
const { test, expect } = require("@playwright/test");

const rows = "[data-project-row]";
const group = (layer) => `[data-project-group="${layer}"]`;
// The inspector also links to neighbors. Select the node in the main map.
const selectButton = (id) => `.map-node[data-select-project="${id}"]`;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

const stack = {
  kernel: ["orditela"],
  tools: ["fl", "aor", "mt"],
  engines: ["nomosica", "aca", "telostate"],
  runtime: ["va"],
  services: ["flr", "ahe", "awp", "acop"],
  system: ["cl", "a4mp", "a4aa", "a4mc"],
};

test("directory lists all fifteen Silverboom projects and the external kernel", async ({ page }) => {
  await expect(page.locator(rows)).toHaveCount(16);
  await expect(page.locator("[data-project-group]")).toHaveCount(6);
  for (const [layer, members] of Object.entries(stack)) {
    await expect(page.locator(group(layer))).toBeVisible();
    await expect(page.locator(`${group(layer)} [data-group-count]`)).toHaveText(`${members.length} ${members.length === 1 ? "project" : "projects"}`);
    const ids = await page.locator(`${group(layer)} ${rows}`).evaluateAll(items =>
      items.map(item => item.dataset.projectRow));
    expect(ids).toEqual(members);
  }
  await expect(page.locator("#results-count")).toHaveText("16 projects");
});

test("operations sit above engines, access and services, with leases and adapters at the base", async ({ page }) => {
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({width, height: 920});
    const positions = await page.locator(".map-lane").evaluateAll(lanes =>
      lanes.map(lane => [...lane.querySelectorAll(".map-node")].map(node => {
        const {top, bottom} = node.getBoundingClientRect();
        return {id: node.dataset.selectProject, top, bottom};
      })));
    expect(positions.map(lane => lane.map(node => node.id))).toEqual(Object.values(stack));
    let previousBottom = 0;
    for (const lane of positions) {
      expect(new Set(lane.map(node => node.top)).size).toBe(1);
      expect(lane[0].top).toBeGreaterThan(previousBottom);
      previousBottom = Math.max(...lane.map(node => node.bottom));
    }
  }
});

test("filter badges derive from the rendered rows", async ({ page }) => {
  // each layer badge equals its group's row count, the all badge equals the
  // total rows, and the layer badges sum to it
  const total = await page.locator(rows).count();
  let sum = 0;
  for (const layer of Object.keys(stack)) {
    const expected = await page.locator(`${group(layer)} ${rows}`).count();
    await expect(
      page.locator(`[data-filter="${layer}"] .filter-count`),
    ).toHaveText(String(expected));
    sum += expected;
  }
  expect(sum).toBe(total);
  await expect(page.locator('[data-filter="all"] .filter-count')).toHaveText(
    String(total),
  );
});

test("directory rows, data, symbols and controls stay in parity", async ({ page }) => {
  // every row id is a project-data id, every id has a capability symbol and
  // at least one select control
  const rowIds = (
    await page
      .locator(rows)
      .evaluateAll((elements) => elements.map((element) => element.dataset.projectRow))
  ).sort();
  const dataIds = (
    await page
      .locator("#project-data")
      .evaluate((element) => JSON.parse(element.textContent).map((project) => project.id))
  ).sort();
  expect(rowIds).toEqual(dataIds);
  for (const id of dataIds) {
    await expect(page.locator(`#part-${id}`)).toHaveCount(1);
    for (const selector of [selectButton(id), "#project-" + id + " summary"]) {
      await expect(page.locator(selector + " .device use")).toHaveAttribute("href", "#part-" + id);
    }
    expect(await page.locator(`[data-select-project="${id}"]`).count()).toBeGreaterThanOrEqual(1);
  }
});

test("all sixteen projects publish unified full titles and Sublica GitHub links", async ({ page }) => {
  await expect(page.locator("header a.button.github")).toHaveAttribute(
    "href",
    "https://github.com/Sublica",
  );
  const expected = {
    orditela: ["Orditela", "https://github.com/Sublica/Orditela"],
    fl: ["Fairliny Gateway", "https://github.com/Sublica/Fairliny"],
    aor: ["Agent Operations Runtime", "https://github.com/Sublica/AgentOps-Runtime"],
    mt: ["Metera", "https://github.com/Sublica/Metera"],
    nomosica: ["Nomosica", "https://github.com/Sublica/Nomosica"],
    aca: ["Acativa", "https://github.com/Sublica/Acativa"],
    telostate: ["Telostate", "https://github.com/Sublica/Telostate"],
    va: ["Virtual Agent", "https://github.com/Sublica/Virtual-Agent"],
    flr: ["Fairliny Registrar", "https://github.com/Sublica/Fairliny-Registrar"],
    ahe: ["Agent Hook Engine", "https://github.com/Sublica/Agent-Hook-Engine"],
    awp: ["Agents with Profiles", "https://github.com/Sublica/Agents-with-Profiles"],
    acop: ["Agent Context Operators", "https://github.com/Sublica/Agent-Context-Operators"],
    cl: ["Credential Lease", "https://github.com/Sublica/Credential-Lease"],
    a4mp: ["Adapters for Model Providers", "https://github.com/Sublica/Adapters-for-Model-Providers"],
    a4aa: ["Adapters for All Agents", "https://github.com/Sublica/Adapters-for-All-Agents"],
    a4mc: ["Adapters for Messenger Channels", "https://github.com/Sublica/Adapters-for-Messenger-Channels"],
  };
  for (const [id, [title, repo]] of Object.entries(expected)) {
    const titleEl = page.locator(`#project-${id} summary strong`);
    await expect(titleEl).toHaveText(title);
    expect(title).not.toContain("-");
    await expect(page.locator(`#project-${id} a.repo`)).toHaveAttribute("href", repo);
    await expect(page.locator(`${selectButton(id)} strong`)).toHaveText(title);
  }
  await expect(page.locator(".part-link.fl span")).toHaveText("Fairliny Gateway");
  await expect(page.locator(".part-link.a4mp span")).toHaveText("Adapters for Model Providers");
});

test("AOR aggregates three peer engines plus transcript and hook inputs", async ({page}) => {
  await expect(page.locator("#architecture-name")).toHaveText("Agent Operations Runtime");
  await expect(page.locator("#architecture-layer")).toHaveText("Operations");
  await expect(page.locator(selectButton("aor"))).toHaveClass(/is-selected/);
  await expect(page.locator("#architecture-repo")).toHaveAttribute("href", "https://github.com/Sublica/AgentOps-Runtime");
  await expect(page.locator(".map-connections.active")).toHaveCount(5);
  for (const from of [...stack.engines, "ahe", "acop"]) {
    const link = page.locator(`.map-connections.active.host[data-from="${from}"][data-to="aor"]`);
    await expect(link).toHaveCSS("marker-end", /tip-active/);
    const end = await link.evaluate(path => {
      const point = path.getPointAtLength(path.getTotalLength());
      const rect = path.ownerSVGElement.getBoundingClientRect();
      return {x: rect.x + point.x, y: rect.y + point.y};
    });
    const target = await page.locator(selectButton("aor")).boundingBox();
    expect(end.x).toBeGreaterThanOrEqual(target.x - 5);
    expect(end.x).toBeLessThanOrEqual(target.x + target.width + 5);
    expect(end.y).toBeGreaterThanOrEqual(target.y);
    expect(end.y).toBeLessThanOrEqual(target.y + target.height + 5);
  }
});

test("VA and AwP share a vertical axis and a straight direct connection", async ({page}) => {
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({width, height: 920});
    const va = await page.locator(selectButton("va")).boundingBox();
    const profile = await page.locator(selectButton("awp")).boundingBox();
    expect(va.y + va.height).toBeLessThan(profile.y);
    expect(Math.abs(va.x + va.width / 2 - profile.x - profile.width / 2)).toBeLessThan(1);
    const path = page.locator('.direct[data-from="awp"][data-to="va"]');
    await expect.poll(() => path.evaluate(el => el.getBBox().width)).toBeLessThan(1);
  }
});

test("A4AA is still selectable in the system layer", async ({page}) => {
  await page.locator(selectButton("a4aa")).click();
  await expect(page.locator("#architecture-name")).toHaveText("Adapters for All Agents");
  await expect(page.locator("#architecture-layer")).toHaveText("System layer");
  await expect(page.locator("#architecture-repo")).toHaveAttribute(
    "href", "https://github.com/Sublica/Adapters-for-All-Agents");
  await expect(page.locator(selectButton("a4aa"))).toHaveClass(/is-selected/);
});

test("selecting a project updates panel, lane highlight and expanded row", async ({ page }) => {
  // when the visitor picks Acativa in the engines row
  await page.locator(selectButton("aca")).click();
  // then the panel, the lane highlight and the directory row all follow
  await expect(page.locator("#architecture-name")).toHaveText("Acativa");
  await expect(page.locator("#architecture-layer")).toHaveText("Engines");
  await expect(page.locator('.map-lane[data-map-layer="engines"]')).toHaveClass(/is-current/);
  await expect(page.locator(`${rows}[data-project-row="aca"]`)).toHaveAttribute("open", "");
  await expect(page.locator("#project-aor")).not.toHaveAttribute("open", "");
});

test("layer filter narrows the directory and rewrites the count", async ({ page }) => {
  // when the visitor filters to the access layer
  await page.locator('[data-filter="runtime"]').click();
  // then only access rows stay and other groups hide
  await expect(page.locator(`${rows}:visible`)).toHaveCount(1);
  await expect(page.locator("#project-va")).toBeVisible();
  await expect(page.locator(group("kernel"))).toBeHidden();
  await expect(page.locator(group("engines"))).toBeHidden();
  await expect(page.locator(group("tools"))).toBeHidden();
  await expect(page.locator(group("services"))).toBeHidden();
  await expect(page.locator(group("system"))).toBeHidden();
  await expect(page.locator("#results-count")).toHaveText("1 project in access");
  await expect(page.locator('[data-filter="runtime"]')).toHaveAttribute("aria-pressed", "true");
});

test("search narrows by code, name, role or layer text", async ({ page }) => {
  // when the visitor searches a lease-related term
  await page.locator("#project-search").fill("process-bound");
  // then only Credential Lease remains
  await expect(page.locator(`${rows}:visible`)).toHaveCount(1);
  await expect(page.locator(`${rows}[data-project-row="cl"]`)).toBeVisible();
  await expect(page.locator("#results-count")).toHaveText("1 project matching your search");
});

test("a query with no match reveals the empty state and clear resets", async ({ page }) => {
  // given a query that matches nothing
  await page.locator("#project-search").fill("zzzz");
  await expect(page.locator(`${rows}:visible`)).toHaveCount(0);
  await expect(page.locator("#empty-state")).toBeVisible();
  // when the visitor clears filters
  await page.locator("#clear-filters").click();
  // then the full directory returns and focus moves back to search
  await expect(page.locator(`${rows}:visible`)).toHaveCount(16);
  await expect(page.locator("#empty-state")).toBeHidden();
  await expect(page.locator("#project-search")).toBeFocused();
});

test("Escape clears the search query", async ({ page }) => {
  await page.locator("#project-search").fill("a4aa");
  await expect(page.locator(`${rows}:visible`)).toHaveCount(1);
  await page.locator("#project-search").press("Escape");
  await expect(page.locator(`${rows}:visible`)).toHaveCount(16);
  await expect(page.locator("#project-search")).toHaveValue("");
});

test("routed links have geometry and every connection has explanations at both ends", async ({ page }) => {
  const routes = await page.locator("#project-data").evaluate(element =>
    JSON.parse(element.textContent).flatMap(({id, direct, host, program}) =>
      Object.entries({direct, host, program}).flatMap(([kind, links]) =>
        Object.entries(links || {}).map(([to, description]) => ({from: id, to, kind, description})),
      ),
    ),
  );
  expect(routes.length).toBeGreaterThanOrEqual(21);
  const detailOnly = new Set(["mt", "orditela"]);
  const wired = routes.filter(r => !detailOnly.has(r.from) && !detailOnly.has(r.to));
  await expect(page.locator(".map-connections")).toHaveCount(wired.length);
  for (const {from, to, kind} of wired) {
    const path = page.locator(`.map-connections.${kind}[data-from="${from}"][data-to="${to}"]`);
    await expect(path).toHaveAttribute("d", /^M[0-9]/);
    expect(await path.evaluate(element => element.getTotalLength())).toBeGreaterThan(0);
  }
  for (const id of await page.locator(rows).evaluateAll(items => items.map(item => item.dataset.projectRow))) {
    await page.locator(selectButton(id)).click();
    const neighbors = routes.filter(route => route.from === id || route.to === id);
    expect(neighbors.length).toBeGreaterThan(0);
    await expect(page.locator(".map-connections.active")).toHaveCount(neighbors.filter(r => wired.includes(r)).length);
    await expect(page.locator("#relations button")).toHaveCount(neighbors.length);
    for (const {from, to, description} of neighbors) {
      const other = id === from ? to : from;
      const inMap = !detailOnly.has(from) && !detailOnly.has(to);
      await expect(page.locator(`.active[data-from="${from}"][data-to="${to}"]`)).toHaveCount(inMap ? 1 : 0);
      await expect(page.locator(selectButton(other))).toHaveClass(/related/);
      await expect(page.locator(`#relations [data-select-project="${other}"]`)).toContainText(description);
    }
  }
});

test("Metera is selectable and searchable under operations", async ({ page }) => {
  await expect(page.locator(rows)).toHaveCount(16);
  await page.locator(selectButton("mt")).click();
  await expect(page.locator("#architecture-name")).toHaveText("Metera");
  await expect(page.locator("#architecture-layer")).toHaveText("Operations");
  await expect(page.locator("#architecture-repo")).toHaveAttribute(
    "href",
    "https://github.com/Sublica/Metera",
  );
  await expect(page.locator("#project-mt")).toHaveAttribute("open", "");
  await page.locator('[data-filter="tools"]').click();
  await expect(page.locator(`${rows}:visible`)).toHaveCount(3);
  await expect(page.locator("#results-count")).toHaveText("3 projects in operations");
  await page.locator("#project-search").fill("quota");
  await expect(page.locator(`${rows}:visible`)).toHaveCount(1);
  await expect(page.locator("#project-mt")).toBeVisible();
  await expect(page.locator("#results-count")).toHaveText(
    "1 project in operations matching your search",
  );
  const projectIds = await page.locator("#project-data").evaluate((element) =>
    JSON.parse(element.textContent).map((project) => project.id),
  );
  expect(projectIds).toContain("mt");
  expect(projectIds).toContain("fl");
  expect(projectIds).toContain("a4mc");
  expect(projectIds).toContain("flr");
  expect(projectIds).toContain("acop");
  expect(projectIds).not.toContain("as");
  expect(projectIds).not.toContain("probator");
  expect(projectIds).not.toContain("gitvault");
});

test("Fairliny Gateway is selectable and searchable under operations", async ({ page }) => {
  const flowNode = page.locator('button.flow-node[data-select-project="fl"]').first();
  await expect(flowNode.locator(".flow-copy span")).toHaveText("Fairliny Gateway");
  await page.locator(selectButton("fl")).click();
  await expect(page.locator("#architecture-name")).toHaveText("Fairliny Gateway");
  await expect(page.locator("#architecture-layer")).toHaveText("Operations");
  await expect(page.locator("#architecture-repo")).toHaveAttribute(
    "href",
    "https://github.com/Sublica/Fairliny",
  );
  await expect(page.locator("#project-fl")).toHaveAttribute("open", "");
  await page.locator('[data-filter="tools"]').click();
  await expect(page.locator("#project-fl")).toBeVisible();
  await page.locator("#project-search").fill("forwarding");
  await expect(page.locator(`${rows}:visible`)).toHaveCount(1);
  await expect(page.locator("#project-fl")).toBeVisible();
});

test("A4MC and Credential Lease share the system layer", async ({ page }) => {
  await page.locator(selectButton("a4mc")).click();
  await expect(page.locator("#architecture-name")).toHaveText(
    "Adapters for Messenger Channels",
  );
  await expect(page.locator("#architecture-layer")).toHaveText("System layer");
  await expect(page.locator("#architecture-repo")).toHaveAttribute(
    "href",
    "https://github.com/Sublica/Adapters-for-Messenger-Channels",
  );
  await expect(page.locator("#project-a4mc")).toHaveAttribute("open", "");
  await page.locator('[data-filter="system"]').click();
  await expect(page.locator(`${rows}:visible`)).toHaveCount(4);
  await expect(page.locator("#project-cl")).toBeVisible();
  await expect(page.locator("#project-a4mc")).toBeVisible();
  await page.locator("#project-search").fill("messenger");
  await expect(page.locator(`${rows}:visible`)).toHaveCount(1);
  await expect(page.locator("#project-a4mc")).toBeVisible();
});

test("Metera and all four foundation projects fit desktop and narrow layouts", async ({ page }) => {
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const selector of [
      selectButton("mt"),
      ...stack.system.map(id => `.foundation-project[data-select-project="${id}"]`),
    ]) {
      const button = page.locator(selector);
      await expect(button).toBeVisible();
      const box = await button.evaluate((element) => {
        const { left, right } = element.getBoundingClientRect();
        return { left, right };
      });
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("the routing illustration opens the gateway, and following a connection reveals its directory entry", async ({ page }) => {
  await page.locator("#project-search").fill("nothing matching");
  await page.locator(".part-link.fl").click();
  await expect(page).toHaveURL(/#architecture$/);
  await expect(page.locator(selectButton("fl"))).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".direct.active")).toHaveCount(2);
  await expect(page.locator(".host.active")).toHaveCount(0);
  await page.locator('#relations [data-select-project="mt"]').click();
  await expect(page.locator("#architecture-name")).toHaveText("Metera");
  await page.locator("[data-view-selected]").click();
  await expect(page).toHaveURL(/#project-mt$/);
  await expect(page.locator("#project-search")).toHaveValue("");
  await expect(page.locator("#project-mt summary")).toBeFocused();
  await page.reload();
  await expect(page.locator("#project-mt")).toHaveAttribute("open", "");
  await expect(page.locator(selectButton("mt"))).toHaveAttribute("aria-pressed", "true");
  await page.locator("#project-mt [data-layer-link]").click();
  await expect(page.locator("#architecture-name")).toBeInViewport();
});

test("the narrow menu and the static illustration work with reduced motion", async ({ page }) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.locator("#menu-toggle").click();
  await expect(page.locator("#menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu-toggle")).toBeFocused();
  await expect(page.locator("#menu")).toBeHidden();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".hero")).toBeVisible();
  expect(await page.locator(".hero").evaluate(node => node.getAnimations({subtree: true}).length)).toBe(0);
  await page.locator(".part-link.mt").click();
  await expect(page.locator("#architecture-name")).toHaveText("Metera");
  await expect(page.locator("#architecture-name")).toBeInViewport();
});

test("all projects and layer links remain reachable across layout breakpoints", async ({ page }) => {
  for (const width of [1600, 1024, 900, 768, 680, 430, 390, 360, 320]) {
    await page.setViewportSize({width, height: 840});
    const clipped = await page.locator(".map-node, .part-link, .actions a, [data-filter], summary strong")
      .evaluateAll(items => items.filter(item => {
        const rect = item.getBoundingClientRect();
        return rect.left < 0 || rect.right > window.innerWidth || item.scrollWidth > item.clientWidth + 1;
      }).map(item => item.textContent.trim()));
    expect(clipped, "clipped elements at " + width).toEqual([]);
  }
});

test("connector paths stay clear of all layer labels and unrelated projects", async ({ page }) => {
  for (const width of [320, 390, 650, 768, 1024, 1200, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const collisions = await page.locator(".network").evaluate(async network => {
      // Wait for ResizeObserver to reroute the paths after the viewport changes.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const area = network.querySelector(".wires").getBoundingClientRect();
      const labels = [...network.querySelectorAll(".lane-label")].map(label => label.getBoundingClientRect());
      return [...network.querySelectorAll(".map-connections")].filter(path => {
        const avoid = [...labels, ...[...network.querySelectorAll(".map-node")]
          .filter(node => ![path.dataset.from, path.dataset.to].includes(node.dataset.selectProject))
          .map(node => node.getBoundingClientRect())];
        const length = path.getTotalLength();
        for (let i = 0; i < length; i += 3) {
          const point = path.getPointAtLength(i);
          const x = area.x + point.x;
          const y = area.y + point.y;
          if (avoid.some(box => x > box.left && x < box.right && y > box.top && y < box.bottom)) return true;
        }
        return false;
      }).map(path => [path.dataset.from, path.dataset.to]);
    });
    expect(collisions, "wire through a label or another node at " + width).toEqual([]);
  }
});

test("each illustrated project opens its own entry from the drawing and the label", async ({ page }) => {
  const parts = ["fl", "a4mp", "cl", "mt"];
  await expect(page.locator(".part-link[data-layer-link]")).toHaveCount(parts.length);
  await expect(page.locator(".routing [data-layer-link=awp]")).toHaveCount(0);
  await expect(page.locator(".part-link.client")).toHaveAttribute("href",
    "docs/infrastructure-matrix.html#model-requests-and-mcp-tools");
  for (const width of [1440, 768, 320]) {
    await page.setViewportSize({width, height: 900});
    for (const id of parts) {
      await page.goto("/#top");
      const link = page.locator(".part-link." + id);
      await expect(link).toHaveAttribute("data-layer-link", id);
      const illustration = await page.locator(".manual .part." + id).boundingBox();
      expect(illustration).not.toBeNull();
      await page.mouse.click(illustration.x + illustration.width / 2, illustration.y + illustration.height / 2);
      await expect(page).toHaveURL(/#architecture$/);
      await expect(page.locator(selectButton(id))).toHaveAttribute("aria-pressed", "true");
      await page.goto("/#top");
      await link.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#architecture$/);
      await expect(page.locator(selectButton(id))).toHaveAttribute("aria-pressed", "true");
    }
  }
});

test("Silverboom wordmark fits the cover, and routing animates once on demand", async ({ page }) => {
  const wordmark = page.getByRole("img", {name: "Silverboom"});
  await expect(page.getByRole("heading", { level: 1, name: "Silverboom" })).toBeVisible();
  await wordmark.evaluate(image => image.decode());
  for (const width of [320, 390, 768, 1280, 1600]) {
    await page.setViewportSize({width, height: 900});
    const mark = await wordmark.boundingBox();
    const diagram = await page.locator(".routing").boundingBox();
    expect(mark.x).toBeGreaterThanOrEqual(0);
    expect(mark.x + mark.width).toBeLessThanOrEqual(width);
    expect(mark.x + mark.width <= diagram.x || mark.y + mark.height <= diagram.y).toBe(true);
  }

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const request = page.locator(".routing");
  const effects = () => request.evaluate(node => node.getAnimations({subtree: true})
    .filter(animation => animation instanceof CSSAnimation).length);
  expect(await effects()).toBe(0);
  // Capture the order even when the browser finishes a short animation between polls.
  await request.evaluate(node => {
    node.dataset.trace = "";
    node.addEventListener("animationstart", event => {
      if (event.target.matches(".incoming")) node.dataset.trace += "in ";
      if (event.target.matches(".dispatch")) node.dataset.trace += "route ";
      if (event.target.matches(".outgoing")) node.dataset.trace += "out ";
    });
  });
  await page.locator(".part-link.fl").hover();
  await expect(request).toHaveAttribute("data-trace", "in route out ");
  await expect.poll(effects).toBe(0);
  await page.mouse.move(0, 0);
  await page.locator(".actions a").last().focus();
  await page.keyboard.press("Tab");
  await expect(page.locator(".part-link.fl")).toBeFocused();
  await expect(request).toHaveAttribute("data-trace", "in route out in route out ");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(effects).toBe(0);
});

test("the cover puts the gateway and metering above the client, with leases and providers below", async ({ page }) => {
  for (const width of [1440, 1024, 900, 768, 390, 320]) {
    await page.setViewportSize({width, height: 920});
    const levels = await page.locator(".routing").evaluate(figure => {
      function center(id) {
        const rect = figure.querySelector(".part." + id).getBoundingClientRect();
        return rect.top + rect.height / 2;
      }
      return {
        user: [center("fl"), center("mt")],
        client: center("client"),
        system: [center("cl"), center("a4mp")],
      };
    });
    expect(Math.max(...levels.user)).toBeLessThan(levels.client);
    expect(Math.min(...levels.system)).toBeGreaterThan(levels.client);
  }
});

test("hooks and transcripts stay together one level above A4AA", async ({ page }) => {
  await page.locator('[data-filter="services"]').click();
  for (const [id, fullName] of [
    ["acop", "Agent Context Operators"],
    ["ahe", "Agent Hook Engine"],
  ]) {
    await expect(page.locator("#project-" + id)).toBeVisible();
    await page.locator(selectButton(id)).click();
    await expect(page.locator("#architecture-layer")).toHaveText("Agent services");
    await expect(page.locator(selectButton("a4aa"))).toHaveClass(/related/);
    const link = page.locator(`.direct.active[data-from="a4aa"][data-to="${id}"]`);
    await expect(link).toHaveCSS("marker-start", "none");
    await expect(link).toHaveCSS("marker-end", /tip-active/);
    await expect(page.locator(`.map-connections[data-from="${id}"][data-to="a4aa"]`)).toHaveCount(0);
    await expect(page.locator('#relations [data-select-project="a4aa"] strong')).toHaveText(
      "Adapters for All Agents → " + fullName,
    );
  }
  await expect(page.locator("#project-a4aa")).toBeHidden();
});

test("Fairliny and AwP have independent connections", async ({page}) => {
  for (const [selected, other] of [["fl", "awp"], ["awp", "fl"]]) {
    await page.locator(selectButton(selected)).click();
    await expect(page.locator(`.map-connections[data-from="${selected}"][data-to="${other}"]`)).toHaveCount(0);
    await expect(page.locator(selectButton(other))).not.toHaveClass(/related/);
    await expect(page.locator(`#relations [data-select-project="${other}"]`)).toHaveCount(0);
  }
});

test("engine filter and project links include Nomosica and Telostate", async ({page}) => {
  await page.locator('[data-filter="engines"]').click();
  await expect(page.locator(rows + ":visible")).toHaveCount(3);
  for (const name of ["Nomosica", "Telostate"]) {
    const id = name.toLowerCase();
    await page.locator("#project-search").fill(name);
    await expect(page.locator(rows + ":visible")).toHaveCount(1);
    await page.locator("#project-" + id + " summary").click();
    await expect(page.locator("#architecture-name")).toHaveText(name);
    await expect(page.locator("#architecture-repo")).toHaveAttribute("href", "https://github.com/Sublica/" + name);
    await expect(page.locator("#project-" + id + " a[href^='docs/']")).toHaveAttribute("href", "docs/infrastructure-matrix.html#" + id);
    await expect(page.locator(selectButton("aor"))).toHaveClass(/related/);
  }
});

test("the gateway, agent and observation columns stay aligned across screen sizes", async ({page}) => {
  for (const width of [1440, 1100, 768, 679, 390, 320]) {
    await page.setViewportSize({width, height: 920});
    const coords = await page.locator(".network").evaluate(network => {
      const boxes = Array.from(network.querySelectorAll(".map-node"), node => {
        const {left, width, top, bottom} = node.getBoundingClientRect();
        return [node.dataset.selectProject, {x: left + width / 2, top, bottom}];
      });
      const {left, bottom} = network.querySelector(".observer-strip").getBoundingClientRect();
      return {byId: Object.fromEntries(boxes), left, bottom};
    });
    const {byId: nodes} = coords;
    for (const id of ["flr", "cl"]) expect(nodes[id].x).toBeCloseTo(nodes.fl.x, 0);
    for (const id of ["aor", "aca", "awp", "a4aa"]) expect(nodes[id].x).toBeCloseTo(nodes.va.x, 0);
    for (const id of stack.engines) {
      expect(nodes[id].top).toBeGreaterThan(nodes.aor.bottom);
      expect(nodes[id].bottom).toBeLessThan(nodes.va.top);
    }
    expect(nodes.va.x).toBeGreaterThan(nodes.fl.x);
    expect(nodes.mt.x).toBeGreaterThan(coords.left);
    expect(coords.bottom).toBeGreaterThan(nodes.a4aa.bottom);
    for (const id of Object.keys(nodes)) {
      if (id !== "mt") expect(nodes[id].x).toBeLessThan(coords.left);
    }
  }
  await expect(page.locator('.host[data-from="va"][data-to="aca"]')).toHaveCount(1);
  await expect(page.locator('.map-connections[data-from="a4aa"][data-to="aca"]')).toHaveCount(0);
  await expect(page.locator('.wires [data-from="mt"], .wires [data-to="mt"]')).toHaveCount(0);
  await page.locator(selectButton("mt")).click();
  await expect(page.locator(".network")).toHaveClass(/observing/);
  for (const id of ["fl", "a4aa", "aca", "acop"]) {
    await expect(page.locator(`#relations [data-select-project="${id}"]`)).toHaveCount(1);
  }
});

test("the registrar supplies MCP tools to VA and keeps model routing separate", async ({page}) => {
  await page.locator(selectButton("flr")).click();
  await expect(page.locator("#architecture-layer")).toHaveText("Agent services");
  const edge = page.locator('.host.active[data-from="flr"][data-to="va"]');
  await expect(edge).toHaveCSS("marker-end", /tip-active/);
  await expect(page.locator('.map-connections[data-from="flr"][data-to="awp"]')).toHaveCount(0);
  await expect(page.locator(selectButton("awp"))).not.toHaveClass(/related/);
  await expect(page.locator("#relations")).toContainText("MCP");
  await page.locator('#relations [data-select-project="va"]').click();
  await expect(page.locator("#architecture-name")).toHaveText("Virtual Agent");
  await expect(edge).toHaveCount(1);
  await page.locator('[data-filter="services"]').click();
  await expect(page.locator("#project-flr")).toBeVisible();
  await expect(page.locator("#project-fl")).toBeHidden();
  await expect(page.locator("#project-va")).toBeHidden();
  await page.locator(selectButton("fl")).click();
  await expect(page.locator("#architecture-layer")).toHaveText("Operations");
  await expect(page.locator("#architecture-description")).toContainText("compatible application");
});

test("Orditela spans the three operating columns without inventing crate links", async ({page}) => {
  await page.goto("/#architecture");
  const overview = page.locator("#kernel-scope");
  const host = page.locator(selectButton("orditela"));
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({width, height: 930});
    const bracket = await page.locator(".host-bracket").boundingBox();
    const kernel = await host.boundingBox();
    const center = kernel.x + kernel.width / 2;
    expect(kernel.y + kernel.height).toBeLessThanOrEqual(bracket.y + 1);
    for (const [i,id] of stack.tools.entries()) {
      const box = await page.locator(selectButton(id)).boundingBox();
      expect(box.y).toBeGreaterThan(bracket.y + bracket.height);
      expect(Math.abs(box.x + box.width / 2 - (bracket.x + i * bracket.width / 2))).toBeLessThan(1);
      if (id === "aor") expect(Math.abs(box.x + box.width / 2 - center)).toBeLessThan(1);
    }
  }
  await host.click();
  await expect(page.locator("#architecture-name")).toHaveText("Orditela");
  await expect(page.locator("#architecture-repo")).toHaveAttribute("href", "https://github.com/Sublica/Orditela");
  await expect(overview.locator("button")).toHaveCount(3);
  await expect(page.locator("#relations button")).toHaveCount(8);
  for (const dep of ["a4aa", "aca", "ahe", "aor", "awp", "nomosica", "telostate", "va"]) {
    await expect(page.locator(`#relations [data-select-project="${dep}"]`)).toBeVisible();
  }
  for (const id of stack.tools) await expect(page.locator(selectButton(id))).toHaveClass(/in-scope/);
  await overview.locator('[data-select-project="aor"]').click();
  await expect(overview).toBeHidden();
  await expect(page.locator(selectButton("aor"))).toHaveClass(/is-selected/);
  await page.locator("#project-search").fill("Orditela");
  await expect(page.locator(rows + ":visible")).toHaveCount(1);
  await expect(page.locator("#project-orditela")).toBeVisible();
});
