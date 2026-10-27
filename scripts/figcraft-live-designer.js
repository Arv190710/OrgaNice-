/**
 * FigCraft Live Designer — Organice Design Studio
 *
 * Streams live design operations to FigCraft Desktop (port 7777),
 * allowing the user to watch the UI materialize layer-by-layer in real time.
 */

const net = require('net');
const fs = require('fs');
const path = require('path');
const { spawn, exec } = require('child_process');

const CLI_PATH = 'C:\\Program Files\\FigCraft\\figcraft-cli.exe';
const APP_PATH = 'C:\\Program Files\\FigCraft\\figcraft.exe';
const DOC_PATH = path.resolve(__dirname, '..', 'organice-showcase.figcraft');
const PREVIEW_PNG = path.resolve(__dirname, '..', 'organice-showcase-preview.png');
const CONTROL_PORT = 7777;

// Pacing delay in milliseconds between elements to allow live visual observation
const LIVE_STEP_DELAY = 60;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function checkPort(port, host = '127.0.0.1', timeout = 300) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(timeout);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

function launchDesktopApp() {
  return new Promise((resolve) => {
    console.log('🚀 FigCraft Desktop not running on port 7777. Launching application...');
    const docArg = fs.existsSync(DOC_PATH) ? ` \\"${DOC_PATH}\\"` : '';
    const cmd = `powershell -NoProfile -Command "Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = '\\"${APP_PATH}\\" --control ${CONTROL_PORT}${docArg}' }"`;
    exec(cmd, (err) => {
      if (err) {
        console.warn('⚠️ Warning launching desktop app:', err.message);
        return resolve(false);
      }
      resolve(true);
    });
  });
}

async function ensureFigCraftReady() {
  let isListening = await checkPort(CONTROL_PORT);
  if (!isListening) {
    await launchDesktopApp();
    for (let i = 0; i < 25; i++) {
      await sleep(200);
      if (await checkPort(CONTROL_PORT)) {
        isListening = true;
        break;
      }
    }
  }

  if (isListening) {
    console.log(`✅ FigCraft Desktop active and listening on port ${CONTROL_PORT}!`);
    return true;
  } else {
    console.warn(`⚠️ Could not connect to FigCraft Desktop on port ${CONTROL_PORT}. Falling back to headless.`);
    return false;
  }
}

function startLiveSession(isAttached) {
  return new Promise((resolve, reject) => {
    const args = isAttached ? ['mcp', '--attach', String(CONTROL_PORT)] : ['mcp'];
    console.log(`📡 Connecting FigCraft MCP bridge (${args.join(' ')})...`);

    const child = spawn(CLI_PATH, args, {
      stdio: ['pipe', 'pipe', 'inherit']
    });

    let buffer = '';
    let reqId = 1;
    const pending = new Map();

    child.stdout.on('data', (data) => {
      buffer += data.toString('utf-8');
      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const msg = JSON.parse(trimmed);
          if (msg.id && pending.has(msg.id)) {
            const { resolve: res, reject: rej } = pending.get(msg.id);
            pending.delete(msg.id);
            if (msg.error) {
              rej(new Error(`MCP error on id ${msg.id}: ${JSON.stringify(msg.error)}`));
            } else {
              res(msg.result);
            }
          }
        } catch (err) {
          // Non-JSON logging
        }
      }
    });

    child.on('error', reject);
    child.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`figcraft-cli exited with code ${code}`));
      }
    });

    function send(method, params = {}) {
      return new Promise((res, rej) => {
        const id = reqId++;
        pending.set(id, { resolve: res, reject: rej });
        const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n';
        child.stdin.write(payload);
      });
    }

    async function callTool(name, args = {}) {
      const res = await send('tools/call', { name, arguments: args });
      if (res && res.content && res.content[0] && res.content[0].text) {
        try {
          return JSON.parse(res.content[0].text);
        } catch (e) {
          return res.content[0].text;
        }
      }
      return res;
    }

    async function executeDesign() {
      // 1. Initialize MCP
      await send('initialize', {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'organice-live-designer', version: '2.0' }
      });

      console.log('\n===============================================================');
      console.log('  🎨 ORGANICE LIVE DESIGN STREAMING ENGINE');
      console.log('  Watch FigCraft Desktop to see the design forged in real time!');
      console.log('===============================================================\n');

      // 2. Open or attach document
      if (fs.existsSync(DOC_PATH)) {
        console.log(`📂 Synchronizing document: ${path.basename(DOC_PATH)}...`);
        try {
          await callTool('open_file', { path: DOC_PATH });
        } catch (e) {
          // Document may already be open in GUI
        }
      }

      // 3. Inspect document & clear obsolete demo layers
      console.log('🔍 Inspecting canvas layer tree...');
      const doc = await callTool('inspect_document', {});
      const existingChildren = (doc.pages[0].children || []).map((c) => c.id);
      if (existingChildren.length > 0) {
        console.log(`🧹 Clearing canvas (${existingChildren.length} existing root layers)...`);
        await callTool('run_command', {
          command: 'edit.delete',
          params: { ids: existingChildren }
        });
        await sleep(LIVE_STEP_DELAY);
      }

      let stepCount = 0;
      const totalEstimatedSteps = 48;

      // Helper to create and highlight layer live
      async function createLive(type, name, x, y, width, height, props = {}, parent = null, text = null) {
        stepCount++;
        const percent = Math.min(100, Math.round((stepCount / totalEstimatedSteps) * 100));
        console.log(`[${String(stepCount).padStart(2, '0')}/${totalEstimatedSteps}] (${percent}%) ➔ Creating ${type.toUpperCase()}: "${name}" [${width}x${height} at (${x}, ${y})]`);

        const args = {
          type,
          name,
          x,
          y,
          width,
          height,
          props
        };
        if (parent !== null) args.parent = parent;
        if (text !== null) args.text = text;

        const data = await callTool('create_node', args);
        const nodeId = data.id;

        // Select the new layer live so FigCraft highlights it with selection handles
        try {
          await callTool('select', { ids: [nodeId] });
        } catch (e) {}

        if (LIVE_STEP_DELAY > 0) {
          await sleep(LIVE_STEP_DELAY);
        }

        return nodeId;
      }

      // --- 4. ROOT DESKTOP ARTBOARD (1440x960) ---
      console.log('\n--- 📐 Step 1: Crafting Root Desktop Artboard (1440x960) ---');
      const rootId = await createLive(
        'frame',
        'Organice Web — Discovery & Community Hub',
        0,
        0,
        1440,
        960,
        {
          fill: '#F8FAFC',
          stroke: '#E2E8F0',
          strokeWeight: 1,
          cornerRadius: 0,
          clip: true
        }
      );

      // --- 5. TOP NAVIGATION BAR ---
      console.log('\n--- 🧭 Step 2: Assembling Navigation Bar (Glass & Brand) ---');
      const navId = await createLive(
        'frame',
        'Header / Navigation Bar',
        0,
        0,
        1440,
        70,
        {
          fill: '#FFFFFF',
          stroke: '#E2E8F0',
          strokeWeight: 1
        },
        rootId
      );

      // Logo Icon + Text
      await createLive('rectangle', 'Logo Icon Backing', 48, 17, 36, 36, { cornerRadius: 8, fill: '#059669' }, navId);
      await createLive('text', 'Logo Icon Letter', 58, 22, 20, 24, { fill: '#FFFFFF', fontSize: 18, fontStyle: 'Bold' }, navId, 'O');
      await createLive('text', 'Brand Title', 94, 23, 120, 22, { fill: '#0F172A', fontSize: 18, fontStyle: 'Bold', letterSpacing: '0.5px' }, navId, 'ORGANICE');

      // Primary Nav Tabs
      await createLive('text', 'Nav Link - Feed', 250, 26, 44, 20, { fill: '#64748B', fontSize: 14, fontStyle: 'Medium' }, navId, 'Feed');

      // Active "Events" Tab with indicator
      await createLive('rectangle', 'Nav Active Pill', 314, 18, 76, 34, { cornerRadius: 6, fill: '#ECFDF5' }, navId);
      await createLive('text', 'Nav Link - Events', 330, 26, 48, 20, { fill: '#047857', fontSize: 14, fontStyle: 'Bold' }, navId, 'Events');

      await createLive('text', 'Nav Link - Organizations', 410, 26, 110, 20, { fill: '#64748B', fontSize: 14, fontStyle: 'Medium' }, navId, 'Organizations');
      await createLive('text', 'Nav Link - Communities', 540, 26, 110, 20, { fill: '#64748B', fontSize: 14, fontStyle: 'Medium' }, navId, 'Communities');
      await createLive('text', 'Nav Link - Sponsors', 670, 26, 80, 20, { fill: '#64748B', fontSize: 14, fontStyle: 'Medium' }, navId, 'Sponsors');

      // Global Search Bar
      await createLive('rectangle', 'Search Box Frame', 790, 16, 360, 38, { cornerRadius: 8, fill: '#F1F5F9', stroke: '#E2E8F0', strokeWeight: 1 }, navId);
      await createLive('text', 'Search Input Placeholder', 812, 26, 320, 18, { fill: '#94A3B8', fontSize: 13 }, navId, '🔍  Search hackathons, clubs, workshops...');

      // Host Event Button & User Profile
      await createLive('rectangle', 'Host Event Button', 1170, 16, 130, 38, { cornerRadius: 8, fill: '#059669' }, navId);
      await createLive('text', 'Host Event Text', 1192, 26, 90, 18, { fill: '#FFFFFF', fontSize: 13, fontStyle: 'Bold' }, navId, '+ Host Event');
      await createLive('ellipse', 'User Avatar Circle', 1320, 16, 38, 38, { fill: '#E2E8F0', stroke: '#059669', strokeWeight: 2 }, navId);
      await createLive('text', 'User Avatar Initials', 1330, 26, 24, 18, { fill: '#0F172A', fontSize: 12, fontStyle: 'Bold' }, navId, 'JD');

      // --- 6. PAGE HERO & QUICK FILTER TABS ---
      console.log('\n--- 🌟 Step 3: Generating Hero Discovery & Filter Pills ---');
      await createLive('text', 'Hero Headline', 48, 100, 700, 36, { fill: '#0F172A', fontSize: 26, fontStyle: 'Bold' }, rootId, 'Discover Campus Life, Tech Events & Student Clubs');
      await createLive('text', 'Hero Subtitle', 48, 140, 850, 20, { fill: '#64748B', fontSize: 14 }, rootId, 'The unified platform uniting university committees, national competitions, workshops, and verified organizations.');

      // Filter Pills
      const filterPills = [
        { label: '🌟 All Events', active: true, width: 110, x: 48 },
        { label: '💻 Hackathons', active: false, width: 120, x: 168 },
        { label: '🛠️ Workshops', active: false, width: 115, x: 298 },
        { label: '🎤 Seminars & Talks', active: false, width: 145, x: 423 },
        { label: '🎓 Student Orgs', active: false, width: 130, x: 578 },
        { label: '🏆 Competitions', active: false, width: 130, x: 718 }
      ];

      for (const pill of filterPills) {
        if (pill.active) {
          await createLive('rectangle', `Pill - ${pill.label}`, pill.x, 175, pill.width, 32, { cornerRadius: 6, fill: '#059669' }, rootId);
          await createLive('text', `Pill Text - ${pill.label}`, pill.x + 14, 182, pill.width - 28, 18, { fill: '#FFFFFF', fontSize: 12, fontStyle: 'Bold' }, rootId, pill.label);
        } else {
          await createLive('rectangle', `Pill - ${pill.label}`, pill.x, 175, pill.width, 32, { cornerRadius: 6, fill: '#FFFFFF', stroke: '#E2E8F0', strokeWeight: 1 }, rootId);
          await createLive('text', `Pill Text - ${pill.label}`, pill.x + 14, 182, pill.width - 28, 18, { fill: '#475569', fontSize: 12, fontStyle: 'Medium' }, rootId, pill.label);
        }
      }

      // Sort / Filter Widget
      await createLive('rectangle', 'Sort Filter Dropdown', 1210, 175, 182, 32, { cornerRadius: 6, fill: '#FFFFFF', stroke: '#E2E8F0', strokeWeight: 1 }, rootId);
      await createLive('text', 'Sort Filter Text', 1224, 182, 160, 18, { fill: '#475569', fontSize: 12, fontStyle: 'Medium' }, rootId, 'Sort: Upcoming Date ▾');

      // --- 7. FEATURED SPOTLIGHT HERO BANNER ---
      console.log('\n--- 🎯 Step 4: Building Featured Spotlight Hero Card ---');
      const spotlightId = await createLive(
        'frame',
        'Spotlight Hero Banner',
        48,
        224,
        1344,
        180,
        {
          cornerRadius: 14,
          fill: '#064E3B',
          stroke: '#047857',
          strokeWeight: 1,
          clip: true
        },
        rootId
      );

      // Spotlight inner graphics & content
      await createLive('rectangle', 'Spotlight Decorative Pattern', 800, -40, 600, 260, { cornerRadius: 20, fill: '#047857' }, spotlightId);
      await createLive('rectangle', 'Tag - Spotlight', 28, 22, 140, 24, { cornerRadius: 4, fill: '#10B981' }, spotlightId);
      await createLive('text', 'Tag Text - Spotlight', 38, 26, 120, 16, { fill: '#FFFFFF', fontSize: 11, fontStyle: 'Bold' }, spotlightId, 'FEATURED EVENT');

      await createLive('text', 'Spotlight Title', 28, 54, 750, 32, { fill: '#FFFFFF', fontSize: 22, fontStyle: 'Bold' }, spotlightId, 'National Student Tech Hackathon 2026');
      await createLive('text', 'Spotlight Org', 28, 90, 600, 20, { fill: '#A7F3D0', fontSize: 14, fontStyle: 'Medium' }, spotlightId, 'Institut Teknologi Bandung • BEM KM ITB — Verified Institution ✓');
      await createLive('text', 'Spotlight Meta', 28, 120, 700, 18, { fill: '#D1FAE5', fontSize: 12 }, spotlightId, '📅 Nov 14–16, 2026 • 📍 Hybrid (ITB Campus & Online Stream) • 🏆 Prize Pool: Rp 50,000,000');

      // Spotlight Action Buttons
      await createLive('rectangle', 'Spotlight Register CTA', 1140, 68, 170, 44, { cornerRadius: 8, fill: '#FFFFFF' }, spotlightId);
      await createLive('text', 'Spotlight CTA Text', 1162, 80, 130, 20, { fill: '#064E3B', fontSize: 13, fontStyle: 'Bold' }, spotlightId, 'Register Free ➔');
      await createLive('rectangle', 'Spotlight Bookmark Btn', 1140, 122, 170, 36, { cornerRadius: 8, fill: '#047857', stroke: '#10B981', strokeWeight: 1 }, spotlightId);
      await createLive('text', 'Spotlight Bookmark Text', 1176, 131, 110, 18, { fill: '#ECFDF5', fontSize: 12, fontStyle: 'Medium' }, spotlightId, '⭐ Save to Calendar');

      // --- 8. 3-COLUMN DISCOVERY EVENT CARDS ---
      console.log('\n--- 🗂️ Step 5: Constructing 3-Column Event Discovery Grid ---');

      async function createEventCard(x, category, catColor, catBg, badge, badgeColor, badgeBg, title, org, date, venue, fee) {
        const cId = await createLive('frame', `Event Card - ${title}`, x, 424, 432, 280, {
          cornerRadius: 12,
          fill: '#FFFFFF',
          stroke: '#E2E8F0',
          strokeWeight: 1,
          clip: true
        }, rootId);

        // Header / Category banner row
        await createLive('rectangle', 'Card Banner Area', 0, 0, 432, 85, { fill: '#F8FAFC' }, cId);
        await createLive('rectangle', 'Category Badge Box', 16, 16, 100, 24, { cornerRadius: 4, fill: catBg }, cId);
        await createLive('text', 'Category Badge Text', 24, 21, 84, 14, { fill: catColor, fontSize: 10, fontStyle: 'Bold' }, cId, category);

        await createLive('rectangle', 'Status Badge Box', 290, 16, 126, 24, { cornerRadius: 4, fill: badgeBg }, cId);
        await createLive('text', 'Status Badge Text', 298, 21, 110, 14, { fill: badgeColor, fontSize: 10, fontStyle: 'Bold' }, cId, badge);

        // Title & Organization
        await createLive('text', 'Card Event Title', 16, 100, 400, 24, { fill: '#0F172A', fontSize: 16, fontStyle: 'Bold' }, cId, title);
        await createLive('text', 'Card Org Info', 16, 128, 400, 18, { fill: '#475569', fontSize: 12, fontStyle: 'Medium' }, cId, org);

        // Meta Details
        await createLive('text', 'Card Date Info', 16, 156, 400, 16, { fill: '#64748B', fontSize: 11 }, cId, `📅 ${date}`);
        await createLive('text', 'Card Venue Info', 16, 178, 400, 16, { fill: '#64748B', fontSize: 11 }, cId, `📍 ${venue}`);

        // Divider
        await createLive('rectangle', 'Card Bottom Divider', 16, 212, 400, 1, { fill: '#F1F5F9' }, cId);

        // Footer Pricing & CTA
        await createLive('text', 'Card Fee Text', 16, 234, 140, 20, { fill: '#0F172A', fontSize: 13, fontStyle: 'Bold' }, cId, fee);
        await createLive('rectangle', 'Card Details CTA', 306, 226, 110, 36, { cornerRadius: 6, fill: '#059669' }, cId);
        await createLive('text', 'Card CTA Text', 324, 235, 80, 18, { fill: '#FFFFFF', fontSize: 12, fontStyle: 'Bold' }, cId, 'View Details');
      }

      await createEventCard(
        48,
        'WORKSHOP', '#2563EB', '#EFF6FF',
        'Starts in 3 Days', '#047857', '#ECFDF5',
        'UI/UX Design Systems & Figma to Code',
        'Organice Product Chapter • Verified Partner',
        'Nov 02, 2026 • 14:00 WIB',
        'Online Zoom Live & Interactive Studio',
        'Open to Public'
      );

      await createEventCard(
        504,
        'CONFERENCE', '#7C3AED', '#F5F3FF',
        'Limited Seats', '#B91C1C', '#FEF2F2',
        'Southeast Asia Youth Leadership Summit',
        'ASEAN Youth Organization (AYO) Global',
        'Dec 05, 2026 • 09:00 WIB',
        'Jakarta International Assembly Hall',
        'Certificate Included'
      );

      await createEventCard(
        960,
        'COMPETITION', '#059669', '#ECFDF5',
        'Registration Open', '#047857', '#ECFDF5',
        'Indonesia Clean Tech Innovation Award',
        'Universitas Indonesia • Research & Dev',
        'Nov 28, 2026 • 10:00 WIB',
        'Hybrid Campus Auditorium & Stream',
        'Free Registration'
      );

      // --- 9. FEATURED STUDENT ORGANIZATIONS ROW ---
      console.log('\n--- 🏫 Step 6: Rendering Featured Student Organizations ---');
      await createLive('text', 'Orgs Section Heading', 48, 726, 400, 24, { fill: '#0F172A', fontSize: 18, fontStyle: 'Bold' }, rootId, 'Featured Student Organizations');
      await createLive('text', 'Orgs Section View All', 1230, 728, 160, 18, { fill: '#059669', fontSize: 13, fontStyle: 'Bold' }, rootId, 'View all 120+ clubs ➔');

      async function createOrgCard(x, initials, initColor, initBg, initBorder, name, subtitle) {
        const oId = await createLive('frame', `Org - ${name}`, x, 760, 432, 90, {
          cornerRadius: 10,
          fill: '#FFFFFF',
          stroke: '#E2E8F0',
          strokeWeight: 1
        }, rootId);

        await createLive('rectangle', 'Org Avatar Box', 16, 16, 56, 56, { cornerRadius: 8, fill: initBg, stroke: initBorder, strokeWeight: 1 }, oId);
        await createLive('text', 'Org Avatar Initials', 28, 32, 34, 20, { fill: initColor, fontSize: 15, fontStyle: 'Bold' }, oId, initials);
        await createLive('text', 'Org Title', 86, 18, 230, 20, { fill: '#0F172A', fontSize: 14, fontStyle: 'Bold' }, oId, name);
        await createLive('text', 'Org Subtitle', 86, 42, 230, 18, { fill: '#64748B', fontSize: 11 }, oId, subtitle);
        await createLive('rectangle', 'Org Follow Button', 330, 28, 86, 32, { cornerRadius: 6, fill: '#F1F5F9', stroke: '#E2E8F0', strokeWeight: 1 }, oId);
        await createLive('text', 'Org Follow Text', 348, 35, 54, 18, { fill: '#0F172A', fontSize: 12, fontStyle: 'Bold' }, oId, '+ Follow');
      }

      await createOrgCard(48, 'ITB', '#047857', '#ECFDF5', '#A7F3D0', 'BEM KM ITB', 'Institut Teknologi Bandung • 3,200 Members');
      await createOrgCard(504, 'UI', '#1D4ED8', '#EFF6FF', '#BFDBFE', 'BEM Universitas Indonesia', 'Universitas Indonesia • 4,800 Members');
      await createOrgCard(960, 'UGM', '#BE185D', '#FDF2F8', '#FBCFE8', 'BEM KM UGM', 'Universitas Gadjah Mada • 3,900 Members');

      // --- 10. FOOTER STRIP ---
      console.log('\n--- 📝 Step 7: Finalizing Footer Bar & Legal Branding ---');
      await createLive('rectangle', 'Footer Divider Line', 48, 874, 1344, 1, { fill: '#E2E8F0' }, rootId);
      await createLive('text', 'Footer Brand Logo', 48, 894, 100, 20, { fill: '#0F172A', fontSize: 13, fontStyle: 'Bold' }, rootId, 'ORGANICE');
      await createLive('text', 'Footer Copyright', 48, 916, 500, 16, { fill: '#94A3B8', fontSize: 11 }, rootId, '© 2026 Organice. Uniting student organizations, communities, and sponsors.');

      await createLive('text', 'Footer Link 1', 1030, 900, 90, 18, { fill: '#64748B', fontSize: 11 }, rootId, 'Privacy Policy');
      await createLive('text', 'Footer Link 2', 1130, 900, 100, 18, { fill: '#64748B', fontSize: 11 }, rootId, 'Terms of Service');
      await createLive('text', 'Footer Link 3', 1240, 900, 150, 18, { fill: '#64748B', fontSize: 11 }, rootId, 'Community Guidelines');

      // Final selection: select root frame
      await callTool('select', { ids: [rootId] });

      // Save document
      console.log(`\n💾 Persisting live changes to: ${DOC_PATH}...`);
      await callTool('save_file', { path: DOC_PATH });

      // Export preview
      console.log(`📸 Exporting high-resolution showcase preview to: ${PREVIEW_PNG}...`);
      try {
        await callTool('export', {
          format: 'png',
          scale: 2,
          ids: [rootId],
          path: PREVIEW_PNG
        });
      } catch (e) {
        console.warn('Export call completed with note:', e.message);
      }

      console.log('\n✨ LIVE DESIGN BUILD COMPLETE!');
      console.log('🎉 FigCraft Desktop canvas is now completely populated with the live Organice interface!');
      child.stdin.end();
      resolve();
    }

    executeDesign().catch((err) => {
      child.kill();
      reject(err);
    });
  });
}

async function main() {
  console.log('⚡ Initializing FigCraft Live Synchronization...');
  const isAttached = await ensureFigCraftReady();
  await startLiveSession(isAttached);

  // Render high-resolution preview with figcraft-cli render
  if (fs.existsSync(CLI_PATH) && fs.existsSync(DOC_PATH)) {
    try {
      const { execSync } = require('child_process');
      execSync(`"${CLI_PATH}" render "${DOC_PATH}" -o "${PREVIEW_PNG}" --scale 2`, { stdio: 'inherit' });
      console.log(`🖼️ Preview rendered successfully at: ${PREVIEW_PNG}`);
    } catch (e) {}
  }
}

main().catch((err) => {
  console.error('❌ Live design session failed:', err);
  process.exit(1);
});
