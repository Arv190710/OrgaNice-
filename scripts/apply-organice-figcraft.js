const { spawn, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const net = require('net');

const CLI_PATH = 'C:\\Program Files\\FigCraft\\figcraft-cli.exe';
const DOC_PATH = path.resolve(__dirname, '..', 'organice-showcase.figcraft');
const PREVIEW_PNG = path.resolve(__dirname, '..', 'organice-showcase-preview.png');

function checkPort(port = 7777) {
  return new Promise((resolve) => {
    const s = net.createConnection({ port, host: '127.0.0.1' }, () => {
      s.destroy();
      resolve(true);
    });
    s.on('error', () => resolve(false));
  });
}

async function runFigCraftSession() {
  const isAttached = await checkPort(7777);
  const args = isAttached ? ['mcp', '--attach', '7777'] : ['mcp'];
  console.log(`Connecting to FigCraft MCP (${args.join(' ')})...`);

  return new Promise((resolve, reject) => {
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
          // ignore non-json log lines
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

    async function execute() {
      // 1. Initialize
      await send('initialize', {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'organice-social-builder', version: '2.0' }
      });

      // 2. Open file
      console.log('Opening file:', DOC_PATH);
      await send('tools/call', {
        name: 'open_file',
        arguments: { path: DOC_PATH }
      });

      // 3. Inspect document to find obsolete layers
      const docRes = await send('tools/call', {
        name: 'inspect_document',
        arguments: {}
      });
      const doc = JSON.parse(docRes.content[0].text);
      const existingChildren = (doc.pages[0].children || []).map((c) => c.id);
      if (existingChildren.length > 0) {
        console.log('Deleting legacy layers:', existingChildren);
        await send('tools/call', {
          name: 'run_command',
          arguments: {
            command: 'edit.delete',
            params: { ids: existingChildren }
          }
        });
      }

      // 4. Create Root Viewport Frame: Organice Mobile Social Media Screen (390x844)
      console.log('Creating Root Mobile Screen Frame (390x844)...');
      const rootRes = await send('tools/call', {
        name: 'create_node',
        arguments: {
          type: 'frame',
          name: 'Organice Mobile — Campus Social Feed',
          x: 60,
          y: 40,
          width: 390,
          height: 844,
          props: {
            fill: '#F8FAFC',
            stroke: '#CBD5E1',
            strokeWeight: 1.5,
            cornerRadius: 44,
            clip: true
          }
        }
      });
      const rootData = JSON.parse(rootRes.content[0].text);
      const rootId = rootData.id;
      console.log('Root Mobile Screen Frame created with ID:', rootId);

      // Helper function to create layers inside root or sub-frames
      async function create(type, name, x, y, width, height, props = {}, parent = rootId, text = null) {
        const args = {
          type,
          name,
          parent,
          x,
          y,
          width,
          height,
          props
        };
        if (text !== null) {
          args.text = text;
        }
        const res = await send('tools/call', {
          name: 'create_node',
          arguments: args
        });
        const data = JSON.parse(res.content[0].text);
        return data.id;
      }

      // --- 5. SYSTEM STATUS BAR (Height 44) ---
      await create('text', 'Status Time', 32, 14, 44, 18, { fill: '#0F172A', fontSize: 14, fontStyle: 'Bold' }, rootId, '9:41');
      await create('rectangle', 'Dynamic Island', 141, 10, 108, 26, { cornerRadius: 13, fill: '#0F172A' }, rootId);
      await create('text', 'Status Battery', 314, 14, 46, 16, { fill: '#0F172A', fontSize: 11, fontStyle: 'Bold' }, rootId, '100% 🔋');

      // --- 6. TOP APP HEADER (Y = 44, H = 48) ---
      const headerId = await create('frame', 'App Header Bar', 0, 44, 390, 48, {
        fill: '#FFFFFF',
        stroke: '#F1F5F9',
        strokeWeight: 1
      }, rootId);

      // Logo Icon & Wordmark
      await create('rectangle', 'Logo Box', 16, 10, 28, 28, { cornerRadius: 6, fill: '#059669' }, headerId);
      await create('text', 'Logo Letter', 24, 14, 14, 18, { fill: '#FFFFFF', fontSize: 15, fontStyle: 'Bold' }, headerId, 'O');
      await create('text', 'Brand Title', 52, 14, 100, 20, { fill: '#0F172A', fontSize: 15, fontStyle: 'Bold', letterSpacing: '0.5px' }, headerId, 'ORGANICE');

      // Header Actions: Search, Notifications, Profile
      await create('rectangle', 'Search Btn', 266, 8, 32, 32, { cornerRadius: 16, fill: '#F8FAFC', stroke: '#E2E8F0', strokeWeight: 1 }, headerId);
      await create('text', 'Search Icon', 276, 16, 16, 16, { fontSize: 11 }, headerId, '🔍');

      await create('rectangle', 'Notif Btn', 306, 8, 32, 32, { cornerRadius: 16, fill: '#F8FAFC', stroke: '#E2E8F0', strokeWeight: 1 }, headerId);
      await create('text', 'Notif Icon', 316, 16, 16, 16, { fontSize: 11 }, headerId, '🔔');
      await create('ellipse', 'Notif Dot', 330, 8, 8, 8, { fill: '#059669' }, headerId);

      await create('ellipse', 'User Avatar', 346, 8, 32, 32, { fill: '#E2E8F0' }, headerId);
      await create('text', 'User Initials', 354, 16, 18, 16, { fill: '#475569', fontSize: 11, fontStyle: 'Bold' }, headerId, 'JD');

      // --- 7. STORIES & CAMPUS CIRCLES TRAY (Y = 94, H = 76) ---
      const trayId = await create('frame', 'Stories Tray', 0, 94, 390, 76, {
        fill: '#FFFFFF',
        stroke: '#F1F5F9',
        strokeWeight: 1
      }, rootId);

      // Helper for Story Circle
      async function createStory(x, initials, label, isUser = false, ringColor = '#059669', bgFill = '#ECFDF5', textFill = '#047857') {
        if (isUser) {
          await create('ellipse', 'User Story Ring', x, 6, 46, 46, { fill: '#F8FAFC', stroke: '#CBD5E1', strokeWeight: 1.5 }, trayId);
          await create('text', 'Add Story Plus', x + 16, 18, 16, 20, { fill: '#059669', fontSize: 18, fontStyle: 'Bold' }, trayId, '+');
          await create('text', 'User Story Label', x - 4, 54, 56, 14, { fill: '#64748B', fontSize: 9, fontStyle: 'Medium', textAlign: 'center' }, trayId, label);
        } else {
          await create('ellipse', 'Story Ring', x, 6, 46, 46, { fill: '#FFFFFF', stroke: ringColor, strokeWeight: 2 }, trayId);
          await create('ellipse', 'Story Fill', x + 3, 9, 40, 40, { fill: bgFill }, trayId);
          await create('text', 'Story Text', x + 4, 23, 38, 14, { fill: textFill, fontSize: 9, fontStyle: 'Bold', textAlign: 'center' }, trayId, initials);
          await create('text', 'Story Label', x - 4, 54, 56, 14, { fill: '#0F172A', fontSize: 9, fontStyle: 'Medium', textAlign: 'center' }, trayId, label);
        }
      }

      await createStory(16, '+', 'Your Story', true);
      await createStory(78, 'ITB', 'BEM ITB', false, '#059669', '#ECFDF5', '#047857');
      await createStory(140, 'UI', 'BEM UI', false, '#059669', '#EFF6FF', '#1D4ED8');
      await createStory(202, 'GDSC', 'GDSC Club', false, '#059669', '#FEF3C7', '#B45309');
      await createStory(264, 'UI/X', 'Design Guild', false, '#E2E8F0', '#FDF2F8', '#BE185D');
      await createStory(326, 'ROBO', 'Robotics', false, '#E2E8F0', '#F3E8FF', '#7E22CE');

      // --- 8. FEED FILTER TABS (Y = 176, H = 30) ---
      await create('rectangle', 'Tab 1 Active Box', 16, 176, 72, 28, { cornerRadius: 14, fill: '#0F172A' }, rootId);
      await create('text', 'Tab 1 Text', 28, 182, 50, 16, { fill: '#FFFFFF', fontSize: 11, fontStyle: 'Bold' }, rootId, 'For You');

      await create('rectangle', 'Tab 2 Box', 94, 176, 78, 28, { cornerRadius: 14, fill: '#FFFFFF', stroke: '#E2E8F0', strokeWeight: 1 }, rootId);
      await create('text', 'Tab 2 Text', 106, 182, 56, 16, { fill: '#475569', fontSize: 11, fontStyle: 'Medium' }, rootId, 'Following');

      await create('rectangle', 'Tab 3 Box', 178, 176, 94, 28, { cornerRadius: 14, fill: '#FFFFFF', stroke: '#E2E8F0', strokeWeight: 1 }, rootId);
      await create('text', 'Tab 3 Text', 188, 182, 74, 16, { fill: '#475569', fontSize: 11, fontStyle: 'Medium' }, rootId, 'Competitions');

      await create('rectangle', 'Tab 4 Box', 278, 176, 96, 28, { cornerRadius: 14, fill: '#FFFFFF', stroke: '#E2E8F0', strokeWeight: 1 }, rootId);
      await create('text', 'Tab 4 Text', 288, 182, 76, 16, { fill: '#475569', fontSize: 11, fontStyle: 'Medium' }, rootId, 'Fundraising');

      // --- 9. POST 1: INSTITUTIONAL ANNOUNCEMENT WITH EVENT CARD (Y = 212, H = 260) ---
      const post1Id = await create('frame', 'Post 1 - BEM ITB', 12, 212, 366, 260, {
        cornerRadius: 14,
        fill: '#FFFFFF',
        stroke: '#E2E8F0',
        strokeWeight: 1
      }, rootId);

      // Post 1 Author Header
      await create('ellipse', 'Post 1 Avatar', 14, 14, 38, 38, { fill: '#ECFDF5', stroke: '#A7F3D0', strokeWeight: 1 }, post1Id);
      await create('text', 'Post 1 Avatar Text', 23, 25, 20, 16, { fill: '#047857', fontSize: 10, fontStyle: 'Bold' }, post1Id, 'ITB');

      await create('text', 'Post 1 Author Name', 58, 14, 90, 18, { fill: '#0F172A', fontSize: 13, fontStyle: 'Bold' }, post1Id, 'BEM KM ITB');
      await create('rectangle', 'Verified Badge Pill', 152, 14, 70, 18, { cornerRadius: 4, fill: '#ECFDF5' }, post1Id);
      await create('text', 'Verified Badge Text', 158, 16, 58, 14, { fill: '#047857', fontSize: 9, fontStyle: 'Bold' }, post1Id, '✓ Verified');

      await create('text', 'Post 1 Author Meta', 58, 34, 180, 14, { fill: '#64748B', fontSize: 10 }, post1Id, '@bemkmitb • 2h ago • ITB Campus');

      await create('rectangle', 'Post 1 Type Box', 264, 14, 88, 18, { cornerRadius: 4, fill: '#F1F5F9' }, post1Id);
      await create('text', 'Post 1 Type Text', 270, 16, 76, 14, { fill: '#475569', fontSize: 8, fontStyle: 'Bold' }, post1Id, 'ANNOUNCEMENT');

      // Post 1 Text Content
      await create('text', 'Post 1 Content', 14, 58, 338, 36, { fill: '#1E293B', fontSize: 11 }, post1Id,
        'Registration is officially open for National Student Tech Hackathon 2026! 🚀 Teams of 3–5 students will build sustainable AI solutions.'
      );

      // Embedded Event Preview Card (from Organice feed design reference)
      const eventCardId = await create('frame', 'Embedded Event Card', 14, 100, 338, 88, {
        cornerRadius: 10,
        fill: '#F8FAFC',
        stroke: '#E2E8F0',
        strokeWeight: 1
      }, post1Id);

      await create('rectangle', 'Cal Box', 12, 12, 34, 34, { cornerRadius: 6, fill: '#ECFDF5', stroke: '#A7F3D0', strokeWeight: 1 }, eventCardId);
      await create('text', 'Cal Icon', 20, 20, 18, 18, { fontSize: 14 }, eventCardId, '📅');

      await create('text', 'Event Title', 54, 12, 270, 18, { fill: '#0F172A', fontSize: 12, fontStyle: 'Bold' }, eventCardId, 'Nusantara HackFest 2026: AI Futures');
      await create('text', 'Event Meta', 54, 30, 270, 14, { fill: '#64748B', fontSize: 10 }, eventCardId, 'Nov 14–16 • Hybrid • Free Entry • Rp 75M Prize Pool');

      await create('rectangle', 'Register Btn', 242, 52, 84, 26, { cornerRadius: 6, fill: '#059669' }, eventCardId);
      await create('text', 'Register Text', 256, 57, 58, 16, { fill: '#FFFFFF', fontSize: 10, fontStyle: 'Bold' }, eventCardId, 'Register ➔');

      // Post 1 Divider
      await create('rectangle', 'Post 1 Divider', 14, 198, 338, 1, { fill: '#F1F5F9' }, post1Id);

      // Social Interactions Bar (Heart, Comment, Share, Bookmark)
      await create('text', 'Heart Icon', 16, 206, 16, 16, { fontSize: 12 }, post1Id, '❤️');
      await create('text', 'Like Count', 34, 206, 30, 16, { fill: '#E11D48', fontSize: 11, fontStyle: 'Bold' }, post1Id, '342');

      await create('text', 'Comment Icon', 84, 206, 16, 16, { fontSize: 12 }, post1Id, '💬');
      await create('text', 'Comment Count', 102, 206, 24, 16, { fill: '#64748B', fontSize: 11 }, post1Id, '48');

      await create('text', 'Share Icon', 144, 206, 16, 16, { fontSize: 12 }, post1Id, '🔁');
      await create('text', 'Share Count', 162, 206, 24, 16, { fill: '#64748B', fontSize: 11 }, post1Id, '19');

      await create('text', 'Bookmark Icon', 332, 206, 18, 16, { fontSize: 12 }, post1Id, '🔖');

      // Quick Comment Input Box
      await create('rectangle', 'Comment Box', 14, 228, 338, 24, { cornerRadius: 6, fill: '#F8FAFC', stroke: '#E2E8F0', strokeWeight: 1 }, post1Id);
      await create('text', 'Comment Placeholder', 24, 233, 240, 14, { fill: '#94A3B8', fontSize: 10 }, post1Id, 'Write a comment as Jane Doe...');

      // --- 10. POST 2: PEER COLLABORATION / TEAM FINDER (Y = 480, H = 184) ---
      const post2Id = await create('frame', 'Post 2 - Sarah Jenkins', 12, 480, 366, 184, {
        cornerRadius: 14,
        fill: '#FFFFFF',
        stroke: '#E2E8F0',
        strokeWeight: 1
      }, rootId);

      await create('ellipse', 'Post 2 Avatar', 14, 14, 38, 38, { fill: '#EFF6FF', stroke: '#BFDBFE', strokeWeight: 1 }, post2Id);
      await create('text', 'Post 2 Avatar Text', 23, 25, 20, 16, { fill: '#1D4ED8', fontSize: 10, fontStyle: 'Bold' }, post2Id, 'SJ');

      await create('text', 'Post 2 Author Name', 58, 14, 110, 18, { fill: '#0F172A', fontSize: 13, fontStyle: 'Bold' }, post2Id, 'Sarah Jenkins');
      await create('text', 'Post 2 Author Meta', 58, 34, 190, 14, { fill: '#64748B', fontSize: 10 }, post2Id, 'Informatics \'24 • UI • 4h ago');

      await create('rectangle', 'Post 2 Badge Box', 256, 14, 96, 18, { cornerRadius: 4, fill: '#EFF6FF' }, post2Id);
      await create('text', 'Post 2 Badge Text', 262, 16, 84, 14, { fill: '#1D4ED8', fontSize: 8, fontStyle: 'Bold' }, post2Id, 'TEAM FINDER');

      await create('text', 'Post 2 Content', 14, 58, 338, 36, { fill: '#1E293B', fontSize: 11 }, post2Id,
        'Looking for 2 frontend developers (Next.js/Tailwind) to team up for HackFest 2026. Building an eco-tracking dApp! DM or drop a comment 👇'
      );

      // Tag Chips
      await create('rectangle', 'Tag 1 Box', 14, 100, 84, 20, { cornerRadius: 4, fill: '#F1F5F9' }, post2Id);
      await create('text', 'Tag 1 Text', 20, 103, 72, 14, { fill: '#475569', fontSize: 9, fontStyle: 'Medium', fill: '#475569' }, post2Id, '#hackfest26');

      await create('rectangle', 'Tag 2 Box', 104, 100, 72, 20, { cornerRadius: 4, fill: '#F1F5F9' }, post2Id);
      await create('text', 'Tag 2 Text', 110, 103, 60, 14, { fill: '#475569', fontSize: 9, fontStyle: 'Medium', fill: '#475569' }, post2Id, '#frontend');

      await create('rectangle', 'Tag 3 Box', 182, 100, 80, 20, { cornerRadius: 4, fill: '#F1F5F9' }, post2Id);
      await create('text', 'Tag 3 Text', 188, 103, 68, 14, { fill: '#475569', fontSize: 9, fontStyle: 'Medium', fill: '#475569' }, post2Id, '#teamup');

      await create('rectangle', 'Post 2 Divider', 14, 130, 338, 1, { fill: '#F1F5F9' }, post2Id);

      // Post 2 Actions
      await create('text', 'P2 Heart', 16, 142, 16, 16, { fontSize: 12 }, post2Id, '🤍');
      await create('text', 'P2 Like Count', 34, 142, 24, 16, { fill: '#64748B', fontSize: 11 }, post2Id, '56');

      await create('text', 'P2 Comment', 84, 142, 16, 16, { fontSize: 12 }, post2Id, '💬');
      await create('text', 'P2 Comment Count', 102, 142, 24, 16, { fill: '#64748B', fontSize: 11 }, post2Id, '14');

      await create('text', 'P2 Share', 144, 142, 16, 16, { fontSize: 12 }, post2Id, '🔁');
      await create('text', 'P2 Share Count', 162, 142, 24, 16, { fill: '#64748B', fontSize: 11 }, post2Id, '5');

      await create('text', 'P2 Bookmark', 332, 142, 18, 16, { fontSize: 12 }, post2Id, '🔖');

      // --- 11. QUICK COMPOSER BAR (Y = 672, H = 38) ---
      const composerId = await create('frame', 'Quick Composer Bar', 12, 672, 366, 38, {
        cornerRadius: 19,
        fill: '#FFFFFF',
        stroke: '#E2E8F0',
        strokeWeight: 1
      }, rootId);

      await create('ellipse', 'Composer Mini Avatar', 6, 5, 28, 28, { fill: '#059669' }, composerId);
      await create('text', 'Composer Mini Letter', 15, 11, 14, 16, { fill: '#FFFFFF', fontSize: 11, fontStyle: 'Bold' }, composerId, 'O');
      await create('text', 'Composer Prompt', 42, 11, 270, 16, { fill: '#94A3B8', fontSize: 10 }, composerId, 'Share an announcement or call for teammates...');
      await create('ellipse', 'Composer Send Circle', 328, 5, 28, 28, { fill: '#ECFDF5' }, composerId);
      await create('text', 'Composer Send Arrow', 337, 10, 16, 16, { fill: '#059669', fontSize: 11, fontStyle: 'Bold' }, composerId, '➔');

      // --- 12. MOBILE BOTTOM NAVIGATION DOCK (Y = 764, H = 80) ---
      const dockId = await create('frame', 'Bottom Navigation Dock', 0, 764, 390, 80, {
        fill: '#FFFFFF',
        stroke: '#E2E8F0',
        strokeWeight: 1
      }, rootId);

      // Item 1: Feed (Active)
      await create('text', 'Nav 1 Icon', 34, 10, 24, 18, { fontSize: 13 }, dockId, '🏠');
      await create('text', 'Nav 1 Label', 32, 28, 28, 14, { fill: '#059669', fontSize: 10, fontStyle: 'Bold' }, dockId, 'Feed');
      await create('ellipse', 'Nav 1 Dot', 43, 44, 6, 6, { fill: '#059669' }, dockId);

      // Item 2: Events
      await create('text', 'Nav 2 Icon', 108, 10, 24, 18, { fontSize: 13 }, dockId, '📅');
      await create('text', 'Nav 2 Label', 104, 28, 34, 14, { fill: '#64748B', fontSize: 10, fontStyle: 'Medium' }, dockId, 'Events');

      // Center FAB (Create Post '+')
      await create('ellipse', 'Nav FAB Circle', 177, 8, 36, 36, { fill: '#059669' }, dockId);
      await create('text', 'Nav FAB Plus', 188, 14, 16, 20, { fill: '#FFFFFF', fontSize: 18, fontStyle: 'Bold' }, dockId, '+');

      // Item 3: Clubs / Orgs
      await create('text', 'Nav 3 Icon', 254, 10, 24, 18, { fontSize: 13 }, dockId, '🏛️');
      await create('text', 'Nav 3 Label', 252, 28, 28, 14, { fill: '#64748B', fontSize: 10, fontStyle: 'Medium' }, dockId, 'Clubs');

      // Item 4: Profile
      await create('text', 'Nav 4 Icon', 328, 10, 24, 18, { fontSize: 13 }, dockId, '👤');
      await create('text', 'Nav 4 Label', 324, 28, 32, 14, { fill: '#64748B', fontSize: 10, fontStyle: 'Medium' }, dockId, 'Profile');

      // iOS Home Indicator Bar
      await create('rectangle', 'Home Indicator', 128, 68, 134, 4, { cornerRadius: 2, fill: '#0F172A' }, dockId);

      // --- 13. SAVE DOCUMENT ---
      console.log('Saving updated document to:', DOC_PATH);
      await send('tools/call', {
        name: 'save_file',
        arguments: { path: DOC_PATH }
      });

      console.log('SUCCESS! Canvas completely rebuilt with authentic Organice Social Media UI.');
      child.stdin.end();
      resolve();
    }

    execute().catch((err) => {
      child.kill();
      reject(err);
    });
  });
}

runFigCraftSession()
  .then(() => {
    console.log('Rendering 2x high-resolution preview PNG with figcraft-cli render...');
    try {
      execSync(`"${CLI_PATH}" render "${DOC_PATH}" -o "${PREVIEW_PNG}" --scale 2`, { stdio: 'inherit' });
    } catch (e) {
      console.warn('Render warning:', e.message);
    }
    process.exit(0);
  })
  .catch((err) => {
    console.error('Execution failed:', err);
    process.exit(1);
  });
