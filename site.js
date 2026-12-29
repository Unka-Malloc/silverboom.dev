(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const normalise = value => value.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const search = get('project-search');
  const filters = [...document.querySelectorAll('[data-filter]')];
  const groups = [...document.querySelectorAll('[data-project-group]')];
  const layers = Object.fromEntries(groups.map(group =>
    [group.dataset.projectGroup, group.querySelector('h3').textContent]));
  const network = document.querySelector('.network');
  const wires = network.querySelector('.wires');
  const panel = get('architecture-selection');
  let activeFilter = 'all';

  // Read the same names, links and descriptions visitors see in the static directory.
  const projects = JSON.parse(get('project-data').textContent).map(data => {
    const row = get('project-' + data.id);
    const code = row.querySelector('.project-code').textContent.trim() || row.querySelector('strong').textContent;
    const name = row.querySelector('strong').textContent;
    const layer = row.closest('[data-project-group]').dataset.projectGroup;
    const terms = normalise([name, code, data.label, layers[layer], row.querySelector('.project-short').textContent,
      row.querySelector('.project-detail p').textContent, row.querySelector('.project-meta span').textContent].join(' '));
    return {...data, row, code, name, layer, terms, caption: layer === "engines" ? name : code};
  });
  const byId = new Map(projects.map(project => [project.id, project]));
  const lanes = [];
  const edges = [];
  const kernel = projects.find(p => p.scope);

  const linkKinds = {direct: 'Crate', program: 'Program', host: 'Via host'};

  function buildNetwork() {
    for (const [level, group] of groups.entries()) {
      const layer = group.dataset.projectGroup;
      const lane = document.createElement('div');
      lane.className = 'map-lane ' + layer;
      lane.dataset.mapLayer = layer;
      lane.setAttribute('role', 'group');
      lane.setAttribute('aria-label', layers[layer]);
      const caption = document.createElement('span');
      caption.className = 'lane-label';
      caption.textContent = layers[layer];
      lane.append(caption);
      for (const project of projects.filter(item => item.layer === layer)) {
        const button = document.createElement('button');
        button.className = 'map-node flow-node';
        if (layer === 'system') button.classList.add('foundation-project');
        button.dataset.selectProject = project.id;
        button.setAttribute('aria-label', 'Select ' + project.name);
        button.setAttribute('aria-controls', panel.id);
        button.innerHTML = `
          <svg class="device" aria-hidden="true" viewBox="-92 -55 186 158"><use href="#part-${project.id}"/></svg>
          <span class="node-label"><strong>${project.caption}</strong>
          <span class="flow-copy">${project.label}<span class="sr-only">${project.name}</span></span></span>`;
        lane.append(button);
        project.node = button;
        project.level = level;
      }
      if (layer === kernel.layer) {
        const bracket = document.createElement('span');
        bracket.className = 'host-bracket';
        bracket.setAttribute('aria-hidden', 'true');
        lane.append(bracket);
      }
      lanes.push(lane);
      network.append(lane);
    }
    // Grouping the three operating roles under the kernel does not
    // assert a crate dependency or a running integration.
    const scopeLinks = get('kernel-scope').querySelector('.scope-links');
    for (const id of kernel.scope) {
      const button = document.createElement('button');
      button.dataset.selectProject = id;
      button.textContent = byId.get(id).name;
      scopeLinks.append(button);
    }
    for (const from of projects) {
      for (const kind of Object.keys(linkKinds)) {
        for (const [id, description] of Object.entries(from[kind] || {})) {
          const to = byId.get(id);
          // Cross-stack links stay in the inspector. The kernel bracket
          // and the observation column are the only overview marks.
          if (from.observer || to.observer || from.scope || to.scope) {
            edges.push({from, to, kind, description});
            continue;
          }
          const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          path.classList.add('map-connections', kind);
          path.dataset.from = from.id;
          path.dataset.to = id;
          wires.append(path);
          edges.push({from, to, description, kind, path});
        }
      }
    }
  }

  // Draw in the direction of use, so the arrowhead always lands at the
  // consumer. Rounding the bends keeps separate lanes readable at crossings.
  function connector(points) {
    const path = ['M' + points[0].join(' ')];
    for (let i = 1; i < points.length - 1; i++) {
      const [x, y] = points[i];
      const [a, b] = points[i-1];
      const [c, d] = points[i+1];
      const radius = Math.min(8, Math.hypot(x-a, y-b)/2, Math.hypot(x-c, y-d)/2);
      if (!radius) continue;
      path.push(`L${x + Math.sign(a-x)*radius} ${y + Math.sign(b-y)*radius}`,
        `Q${x} ${y} ${x + Math.sign(c-x)*radius} ${y + Math.sign(d-y)*radius}`);
    }
    return path.join(' ') + ' L' + points.at(-1).join(' ');
  }

  // Reserve gaps on either side of the gateway and the agent axis.
  // Only connections that skip rows need a track.
  const channels = [
    ['cl:fl'],
    ['a4mp:fl'],
    ['ahe:aor'],
    ['a4aa:va', 'acop:aor'],
  ];

  function drawWires() {
    const bounds = network.getBoundingClientRect();
    const boxes = new Map(projects.map(({id, node, level}) => {
      const rect = node.getBoundingClientRect();
      return [id, {
        level, width: rect.width,
        x: rect.left - bounds.left + rect.width / 2,
        y: rect.top - bounds.top + rect.height / 2,
        top: rect.top - bounds.top,
        bottom: rect.bottom - bounds.top,
      }];
    }));
    const rows = lanes.map((_, i) => [...boxes.values()].filter(box => box.level === i));
    const first = boxes.get('fl');
    network.style.setProperty('--operations-top', (first.top - 10) + 'px');
    const second = boxes.get('nomosica');
    const pitch = second.x - first.x;
    // Engine labels occupy more of their columns on phones. Route in
    // the intersection of the actual open gaps across every layer.
    const tracks = new Map();
    const boxesHere = [...boxes.values()].filter(box => box.level !== kernel.level);
    channels.forEach((ids, index) => {
      const axis = first.x + (index - .5) * pitch;
      const left = Math.max(axis - pitch/5, ...boxesHere.filter(b => b.x < axis).map(b => b.x + b.width/2));
      const right = Math.min(axis + pitch/5, ...boxesHere.filter(b => b.x > axis).map(b => b.x - b.width/2));
      const center = (left + right) / 2;
      const spacing = Math.min(9, (right - left) / (ids.length + 1));
      ids.forEach((id, i) => tracks.set(id, center + (i - (ids.length-1)/2) * spacing));
    });
    const routes = edges.filter(edge => edge.path).map(({from, to, path}) => {
      const a = boxes.get(from.id);
      const b = boxes.get(to.id);
      const reverse = a.level > b.level;
      const [high, low] = reverse ? [b, a] : [a, b];
      const track = tracks.get(from.id + ':' + to.id);
      // Hooks and transcripts enter the sides of AOR. Its three engine
      // inputs then have their own unobstructed arrows along the bottom.
      const side = to.id === 'aor' && from.layer === 'services';
      return {path, reverse, side, high, low, track, topX: high.x, bottomX: low.x};
    });

    // Center a straight link (especially VA / AwP) on its shared axis.
    // Fan everything else into a separate port, sorted by approach.
    for (const row of rows) {
      for (const box of row) {
        for (const upper of [true, false]) {
          const ports = routes.filter(r => r.high.level !== r.low.level && !(upper && r.side) && (upper ? r.high : r.low) === box);
          const approach = r => r.track ?? (upper ? r.low : r.high).x;
          ports.sort((a, b) => approach(a) - approach(b));
          const straight = ports.findIndex(r => Math.abs(approach(r) - box.x) < 1);
          const pivot = straight === -1 ? (ports.length - 1)/2 : straight;
          const step = Math.min(19, box.width / (2 * Math.max(pivot, ports.length - pivot - 1) + 1));
          ports.forEach((r, i) => {
            r[upper ? 'topX' : 'bottomX'] = box.x + (i - pivot) * step;
          });
        }
      }
    }

    for (const {high, low, track, path, reverse, side, topX, bottomX} of routes) {
      if (high.level === low.level) {
        const sign = Math.sign(low.x - high.x);
        if (Math.abs(high.x - low.x) > pitch * 1.5) {
          const rail = high.bottom + (rows[high.level + 1][0].top - high.bottom) / 2;
          path.setAttribute('d', connector([[high.x, high.bottom + 2], [high.x, rail],
            [low.x - sign*12, rail], [low.x - sign*12, low.bottom + 2]]));
        } else {
          path.setAttribute('d', `M${high.x + sign*(high.width/2+2)} ${high.y}H${low.x - sign*(low.width/2+2)}`);
        }
        continue;
      }
      const top = high.bottom + 2;
      const bottom = low.top - 2;
      const start = [topX, top];
      const end = [bottomX, bottom];
      const gap = rows[high.level+1][0].top - high.bottom;
      let points;
      if (track === undefined && Math.abs(topX - bottomX) < .1) {
        points = [start, end];
      } else if (side) {
        const sign = Math.sign(track - high.x);
        const port = high.x + sign * Math.min(66, high.width / 2, Math.abs(track - high.x) - 10);
        const y = high.bottom - 11;
        const turn = bottom - gap * .46;
        points = [[port, y], [track, y], [track, turn], [bottomX, turn], end];
      } else if (track === undefined) {
        if (low.level !== high.level + 1) throw new Error('Missing route for ' + path.dataset.from + ' to ' + path.dataset.to);
        const mid = top + (bottom - top) * (Math.abs(topX - bottomX) > pitch * 1.2 ? .3 : .43);
        points = [start, [topX, mid], [bottomX, mid], end];
      } else {
        const lowerGap = low.top - rows[low.level-1][0].bottom;
        const exit = top + gap * (.65 - Math.min(.4, Math.abs(track - high.x) / pitch * .65));
        const entry = bottom - lowerGap * (.22 + high.level * .115);
        points = [start, [topX, exit], [track, exit], [track, entry], [bottomX, entry], end];
      }
      path.setAttribute('d', connector(reverse ? points.reverse() : points));
    }
  }

  function showConnections(project) {
    const related = new Set();
    const list = get('relations');
    list.replaceChildren();
    const ordered = edges.filter(e => e.from === project || e.to === project);
    for (const {path} of edges) path?.classList.remove('active');
    network.classList.toggle('observing', !!project.observer);
    get('kernel-scope').hidden = !project.scope;
    for (const {from, to, path, kind, description} of ordered) {
      if (path) {
        path.classList.add('active');
        wires.append(path);
      }
      const other = from === project ? to : from;
      related.add(other);
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.dataset.selectProject = other.id;
      const relation = to.id === 'aor' && from.layer === 'engines' ? 'Engine input' : linkKinds[kind];
      button.innerHTML = `<span class="relation-copy"><strong>${from.caption} → ${to.caption}</strong>
        <small>${relation}</small><span>${description}</span></span>
        <svg class="icon" aria-hidden="true"><use href="#icon-next"/></svg>`;
      item.append(button);
      list.append(item);
    }
    get('relation-count').textContent = ordered.length;
    panel.classList.toggle('compact', ordered.length > 5);
    for (const item of projects) {
      const selected = item === project;
      item.node.setAttribute('aria-pressed', String(selected));
      item.node.classList.toggle('is-selected', selected);
      item.node.classList.toggle('related', related.has(item));
      item.node.classList.toggle('in-scope', !!project.scope?.includes(item.id));
    }
  }

  function selectProject(id, expand = true) {
    const project = byId.get(id);
    get('relations').scrollTop = 0;
    lanes.forEach(lane => lane.classList.toggle('is-current', lane.dataset.mapLayer === project.layer));
    network.dataset.layer = panel.dataset.layer = project.layer;
    get('architecture-name').textContent = project.name;
    get('architecture-layer').textContent = project.scope ? 'Sublica · Host kernel' : layers[project.layer];
    get('architecture-symbol').setAttribute('href', '#part-' + id);
    get('architecture-description').textContent = project.row.querySelector('.project-detail p').textContent;
    const repo = get('architecture-repo');
    repo.href = project.row.querySelector('.repo').href;
    repo.setAttribute('aria-label', 'Open ' + project.name + ' on GitHub');
    panel.querySelector('[data-view-selected]').href = '#' + project.row.id;
    showConnections(project);
    for (const item of projects) item.row.open = expand && project === item;
  }

  function filterProjects() {
    const query = normalise(search.value);
    let visible = 0;
    for (const {row, layer, terms} of projects) {
      row.hidden = (activeFilter !== 'all' && activeFilter !== layer) || !terms.includes(query);
      if (!row.hidden) visible++;
    }
    for (const group of groups) {
      const matching = group.querySelectorAll('[data-project-row]:not([hidden])').length;
      group.hidden = matching === 0;
      group.querySelector('[data-group-count]').textContent = `${matching} ${matching === 1 ? 'project' : 'projects'}`;
    }
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === activeFilter)));
    get('results-count').textContent = `${visible} ${visible === 1 ? 'project' : 'projects'}${activeFilter !== 'all' ? ' in ' + layers[activeFilter].toLowerCase() : ''}${search.value.trim() ? ' matching your search' : ''}`;
    get('empty-state').hidden = visible !== 0;
  }

  function resetFilters() {
    activeFilter = 'all';
    search.value = '';
    filterProjects();
  }

  function openLinkedProject() {
    const id = location.hash.slice('#project-'.length);
    if (!location.hash.startsWith('#project-') || !byId.has(id)) return;
    resetFilters();
    selectProject(id);
    const row = byId.get(id).row;
    row.scrollIntoView({block: 'start'});
    row.querySelector('summary').focus({preventScroll: true});
  }

  buildNetwork();
  document.querySelector('.explorer').addEventListener('click', event => {
    const button = event.target.closest('[data-select-project]');
    if (!button) return;
    const id = button.dataset.selectProject;
    const fromPanel = panel.contains(button);
    selectProject(id);
    if (fromPanel) {
      byId.get(id).node.focus({preventScroll: true});
      network.scrollIntoView({block: 'nearest'});
    } else if (get('architecture-name').getBoundingClientRect().bottom > innerHeight) {
      get('architecture-description').scrollIntoView({block: 'nearest'});
    }
  });
  document.querySelectorAll('[data-layer-link]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      selectProject(link.dataset.layerLink);
      // A project jump should reveal the selection beneath the map on phones.
      if (link.matches('.part-link, .project-meta a')) {
        requestAnimationFrame(() => {
          const name = get('architecture-name');
          if (location.hash === '#architecture' && name.getBoundingClientRect().bottom > innerHeight) {
            name.scrollIntoView({block: 'nearest'});
          }
        });
      }
    });
  });
  panel.querySelector('[data-view-selected]').addEventListener('click', event => {
    if (location.hash === event.currentTarget.hash) {
      event.preventDefault();
      openLinkedProject();
    } else resetFilters();
  });
  for (const {row, id} of projects) {
    row.querySelector('summary').addEventListener('click', event => {
      event.preventDefault();
      selectProject(id, !row.open);
    });
  }
  for (const button of filters) {
    const layer = button.dataset.filter;
    button.querySelector('.filter-count').textContent = projects.filter(item => layer === 'all' || item.layer === layer).length;
    button.addEventListener('click', () => {
      activeFilter = layer;
      filterProjects();
    });
  }
  search.addEventListener('input', filterProjects);
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      search.value = '';
      filterProjects();
    }
  });
  get('clear-filters').addEventListener('click', () => {
    resetFilters();
    search.focus();
  });

  const menuToggle = get('menu-toggle');
  function setMenu(open) {
    menuToggle.setAttribute('aria-expanded', String(open));
    get('menu').classList.toggle('open', open);
    if (open) get('menu').querySelector('a').focus();
  }
  menuToggle.addEventListener('click', () => setMenu(menuToggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', event => {
    if (get('menu').classList.contains('open') && !menuToggle.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && get('menu').classList.contains('open')) {
      setMenu(false);
      menuToggle.focus();
    }
  });
  const nav = [...get('menu').querySelectorAll('a[href^="#"]')];
  function updateNavigation() {
    const current = nav.findLast(link => document.querySelector(link.hash).getBoundingClientRect().top <= innerHeight * .3);
    for (const link of nav) {
      if (link === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll', updateNavigation, {passive: true});
  document.querySelectorAll('[data-enhanced-only]').forEach(element => { element.hidden = false; });
  selectProject('aor');
  filterProjects();
  openLinkedProject();
  window.addEventListener('hashchange', openLinkedProject);
  updateNavigation();
  const observer = new ResizeObserver(drawWires);
  observer.observe(network);
  projects.forEach(project => observer.observe(project.node));
})();
