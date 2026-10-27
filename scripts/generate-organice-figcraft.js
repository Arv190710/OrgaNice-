const fs = require('fs');
const path = require('path');

const commands = [
  // 1. Delete previous mock
  {
    command: "edit.delete",
    params: { ids: [2] }
  },

  // 2. Create Root Desktop Viewport Frame (1280x880)
  {
    command: "node.create",
    as: "root",
    params: {
      type: "frame",
      name: "Organice Web — Event Discovery & Directory",
      x: 60,
      y: 60,
      width: 1280,
      height: 880,
      props: {
        fill: "#F8FAFC",
        clip: true
      }
    }
  },

  // --- NAVIGATION BAR (Height 64) ---
  {
    command: "node.create",
    as: "navbar",
    params: {
      type: "frame",
      name: "Top Navigation Bar",
      parent: { "$ref": "root" },
      x: 0,
      y: 0,
      width: 1280,
      height: 64,
      props: {
        fill: "#FFFFFF",
        stroke: "#E2E8F0",
        strokeWeight: 1
      }
    }
  },
  // Logo Icon
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Logo Icon",
      parent: { "$ref": "navbar" },
      x: 48,
      y: 18,
      width: 28,
      height: 28,
      props: {
        cornerRadius: 6,
        fill: "#059669"
      }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Logo Letter",
      parent: { "$ref": "navbar" },
      text: "O",
      x: 56,
      y: 22,
      props: {
        fill: "#FFFFFF",
        fontSize: 16,
        fontStyle: "Bold"
      }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Brand Text",
      parent: { "$ref": "navbar" },
      text: "ORGANICE",
      x: 86,
      y: 22,
      props: {
        fill: "#0F172A",
        fontSize: 16,
        fontStyle: "Bold",
        letterSpacing: "0.5px"
      }
    }
  },
  // Nav Links
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Nav - Feed",
      parent: { "$ref": "navbar" },
      text: "Feed",
      x: 230,
      y: 24,
      props: { fill: "#64748B", fontSize: 14, fontStyle: "Medium" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Nav - Events",
      parent: { "$ref": "navbar" },
      text: "Events",
      x: 295,
      y: 24,
      props: { fill: "#059669", fontSize: 14, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Nav Active Indicator",
      parent: { "$ref": "navbar" },
      x: 295,
      y: 60,
      width: 44,
      height: 3,
      props: { fill: "#059669" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Nav - Organizations",
      parent: { "$ref": "navbar" },
      text: "Organizations",
      x: 370,
      y: 24,
      props: { fill: "#64748B", fontSize: 14, fontStyle: "Medium" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Nav - Connections",
      parent: { "$ref": "navbar" },
      text: "Connections",
      x: 495,
      y: 24,
      props: { fill: "#64748B", fontSize: 14, fontStyle: "Medium" }
    }
  },
  // Search Bar
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Search Input Box",
      parent: { "$ref": "navbar" },
      x: 640,
      y: 14,
      width: 330,
      height: 36,
      props: {
        cornerRadius: 8,
        fill: "#F1F5F9",
        stroke: "#E2E8F0",
        strokeWeight: 1
      }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Search Placeholder",
      parent: { "$ref": "navbar" },
      text: "Search events, workshops, organizations...",
      x: 656,
      y: 24,
      props: { fill: "#94A3B8", fontSize: 12 }
    }
  },
  // Right Actions
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Create Event Button",
      parent: { "$ref": "navbar" },
      x: 1000,
      y: 14,
      width: 120,
      height: 36,
      props: { cornerRadius: 8, fill: "#059669" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Create Event Label",
      parent: { "$ref": "navbar" },
      text: "+ Host Event",
      x: 1024,
      y: 23,
      props: { fill: "#FFFFFF", fontSize: 12, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "ellipse",
      name: "User Avatar",
      parent: { "$ref": "navbar" },
      x: 1140,
      y: 14,
      width: 36,
      height: 36,
      props: { fill: "#E2E8F0" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "User Avatar Initials",
      parent: { "$ref": "navbar" },
      text: "JD",
      x: 1150,
      y: 23,
      props: { fill: "#475569", fontSize: 12, fontStyle: "Bold" }
    }
  },

  // --- PAGE HEADER & CONTROLS ---
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Page Heading",
      parent: { "$ref": "root" },
      text: "Explore Campus Events & Competitions",
      x: 48,
      y: 92,
      props: { fill: "#0F172A", fontSize: 24, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Page Subheading",
      parent: { "$ref": "root" },
      text: "Discover verified student activities, national hackathons, and community workshops.",
      x: 48,
      y: 126,
      props: { fill: "#64748B", fontSize: 14 }
    }
  },

  // Filter Tabs Bar
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Filter Tab 1 - Active",
      parent: { "$ref": "root" },
      x: 48,
      y: 160,
      width: 90,
      height: 32,
      props: { cornerRadius: 6, fill: "#ECFDF5", stroke: "#A7F3D0", strokeWeight: 1 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Filter Tab 1 Label",
      parent: { "$ref": "root" },
      text: "All Events",
      x: 64,
      y: 168,
      props: { fill: "#047857", fontSize: 12, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Filter Tab 2",
      parent: { "$ref": "root" },
      x: 146,
      y: 160,
      width: 110,
      height: 32,
      props: { cornerRadius: 6, fill: "#FFFFFF", stroke: "#E2E8F0", strokeWeight: 1 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Filter Tab 2 Label",
      parent: { "$ref": "root" },
      text: "Competitions",
      x: 162,
      y: 168,
      props: { fill: "#475569", fontSize: 12, fontStyle: "Medium" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Filter Tab 3",
      parent: { "$ref": "root" },
      x: 264,
      y: 160,
      width: 100,
      height: 32,
      props: { cornerRadius: 6, fill: "#FFFFFF", stroke: "#E2E8F0", strokeWeight: 1 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Filter Tab 3 Label",
      parent: { "$ref": "root" },
      text: "Workshops",
      x: 280,
      y: 168,
      props: { fill: "#475569", fontSize: 12, fontStyle: "Medium" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Filter Tab 4",
      parent: { "$ref": "root" },
      x: 372,
      y: 160,
      width: 130,
      height: 32,
      props: { cornerRadius: 6, fill: "#FFFFFF", stroke: "#E2E8F0", strokeWeight: 1 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Filter Tab 4 Label",
      parent: { "$ref": "root" },
      text: "Seminars & Talks",
      x: 388,
      y: 168,
      props: { fill: "#475569", fontSize: 12, fontStyle: "Medium" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Sort Dropdown Box",
      parent: { "$ref": "root" },
      x: 1070,
      y: 160,
      width: 160,
      height: 32,
      props: { cornerRadius: 6, fill: "#FFFFFF", stroke: "#E2E8F0", strokeWeight: 1 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Sort Dropdown Label",
      parent: { "$ref": "root" },
      text: "Sort: Upcoming Date ▾",
      x: 1084,
      y: 168,
      props: { fill: "#475569", fontSize: 12, fontStyle: "Medium" }
    }
  },

  // --- 3-COLUMN EVENT CARDS (Y = 216) ---

  // CARD 1: Hackathon (Col 1: x=48)
  {
    command: "node.create",
    as: "card1",
    params: {
      type: "frame",
      name: "Event Card 1",
      parent: { "$ref": "root" },
      x: 48,
      y: 216,
      width: 376,
      height: 320,
      props: {
        cornerRadius: 12,
        fill: "#FFFFFF",
        stroke: "#E2E8F0",
        strokeWeight: 1,
        clip: true
      }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 1 Banner Area",
      parent: { "$ref": "card1" },
      x: 0,
      y: 0,
      width: 376,
      height: 124,
      props: { fill: "#F1F5F9" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 1 Badge Category",
      parent: { "$ref": "card1" },
      x: 16,
      y: 16,
      width: 86,
      height: 22,
      props: { cornerRadius: 4, fill: "#FFFFFF" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 1 Category Text",
      parent: { "$ref": "card1" },
      text: "HACKATHON",
      x: 24,
      y: 21,
      props: { fill: "#059669", fontSize: 10, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 1 Badge Status",
      parent: { "$ref": "card1" },
      x: 250,
      y: 16,
      width: 110,
      height: 22,
      props: { cornerRadius: 4, fill: "#FEF2F2" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 1 Status Text",
      parent: { "$ref": "card1" },
      text: "Registration Open",
      x: 258,
      y: 21,
      props: { fill: "#B91C1C", fontSize: 10, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 1 Title",
      parent: { "$ref": "card1" },
      text: "National Student Tech Hackathon 2026",
      x: 16,
      y: 140,
      props: { fill: "#0F172A", fontSize: 15, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 1 Organizer",
      parent: { "$ref": "card1" },
      text: "Institut Teknologi Bandung • BEM KM",
      x: 16,
      y: 168,
      props: { fill: "#475569", fontSize: 12, fontStyle: "Medium" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 1 Verified Pill",
      parent: { "$ref": "card1" },
      x: 16,
      y: 192,
      width: 126,
      height: 20,
      props: { cornerRadius: 4, fill: "#ECFDF5" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 1 Verified Text",
      parent: { "$ref": "card1" },
      text: "✓ Verified Institution",
      x: 24,
      y: 196,
      props: { fill: "#047857", fontSize: 10, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 1 Date & Venue",
      parent: { "$ref": "card1" },
      text: "📅 Nov 14–16, 2026 • Hybrid (Campus & Online)",
      x: 16,
      y: 224,
      props: { fill: "#64748B", fontSize: 11 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 1 Divider",
      parent: { "$ref": "card1" },
      x: 16,
      y: 256,
      width: 344,
      height: 1,
      props: { fill: "#F1F5F9" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 1 Fee",
      parent: { "$ref": "card1" },
      text: "Free Entry",
      x: 16,
      y: 276,
      props: { fill: "#0F172A", fontSize: 12, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 1 CTA",
      parent: { "$ref": "card1" },
      x: 246,
      y: 268,
      width: 114,
      height: 32,
      props: { cornerRadius: 6, fill: "#059669" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 1 CTA Text",
      parent: { "$ref": "card1" },
      text: "View Details",
      x: 268,
      y: 276,
      props: { fill: "#FFFFFF", fontSize: 11, fontStyle: "Bold" }
    }
  },

  // CARD 2: Design Systems Workshop (Col 2: x=452)
  {
    command: "node.create",
    as: "card2",
    params: {
      type: "frame",
      name: "Event Card 2",
      parent: { "$ref": "root" },
      x: 452,
      y: 216,
      width: 376,
      height: 320,
      props: {
        cornerRadius: 12,
        fill: "#FFFFFF",
        stroke: "#E2E8F0",
        strokeWeight: 1,
        clip: true
      }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 2 Banner Area",
      parent: { "$ref": "card2" },
      x: 0,
      y: 0,
      width: 376,
      height: 124,
      props: { fill: "#F1F5F9" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 2 Badge Category",
      parent: { "$ref": "card2" },
      x: 16,
      y: 16,
      width: 80,
      height: 22,
      props: { cornerRadius: 4, fill: "#FFFFFF" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 2 Category Text",
      parent: { "$ref": "card2" },
      text: "WORKSHOP",
      x: 24,
      y: 21,
      props: { fill: "#2563EB", fontSize: 10, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 2 Badge Date",
      parent: { "$ref": "card2" },
      x: 260,
      y: 16,
      width: 100,
      height: 22,
      props: { cornerRadius: 4, fill: "#F8FAFC" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 2 Date Badge Text",
      parent: { "$ref": "card2" },
      text: "Starts in 3 Days",
      x: 270,
      y: 21,
      props: { fill: "#475569", fontSize: 10, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 2 Title",
      parent: { "$ref": "card2" },
      text: "Design Systems & Figma to Code",
      x: 16,
      y: 140,
      props: { fill: "#0F172A", fontSize: 15, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 2 Organizer",
      parent: { "$ref": "card2" },
      text: "Organice Product & Design Chapter",
      x: 16,
      y: 168,
      props: { fill: "#475569", fontSize: 12, fontStyle: "Medium" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 2 Verified Pill",
      parent: { "$ref": "card2" },
      x: 16,
      y: 192,
      width: 130,
      height: 20,
      props: { cornerRadius: 4, fill: "#EFF6FF" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 2 Verified Text",
      parent: { "$ref": "card2" },
      text: "✓ Verified Community",
      x: 24,
      y: 196,
      props: { fill: "#1D4ED8", fontSize: 10, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 2 Date & Venue",
      parent: { "$ref": "card2" },
      text: "📅 Nov 02, 2026 • 14:00 WIB • Zoom Live",
      x: 16,
      y: 224,
      props: { fill: "#64748B", fontSize: 11 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 2 Divider",
      parent: { "$ref": "card2" },
      x: 16,
      y: 256,
      width: 344,
      height: 1,
      props: { fill: "#F1F5F9" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 2 Fee",
      parent: { "$ref": "card2" },
      text: "Open to Public",
      x: 16,
      y: 276,
      props: { fill: "#0F172A", fontSize: 12, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 2 CTA",
      parent: { "$ref": "card2" },
      x: 246,
      y: 268,
      width: 114,
      height: 32,
      props: { cornerRadius: 6, fill: "#059669" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 2 CTA Text",
      parent: { "$ref": "card2" },
      text: "View Details",
      x: 268,
      y: 276,
      props: { fill: "#FFFFFF", fontSize: 11, fontStyle: "Bold" }
    }
  },

  // CARD 3: Youth Leadership Forum (Col 3: x=856)
  {
    command: "node.create",
    as: "card3",
    params: {
      type: "frame",
      name: "Event Card 3",
      parent: { "$ref": "root" },
      x: 856,
      y: 216,
      width: 376,
      height: 320,
      props: {
        cornerRadius: 12,
        fill: "#FFFFFF",
        stroke: "#E2E8F0",
        strokeWeight: 1,
        clip: true
      }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 3 Banner Area",
      parent: { "$ref": "card3" },
      x: 0,
      y: 0,
      width: 376,
      height: 124,
      props: { fill: "#F1F5F9" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 3 Badge Category",
      parent: { "$ref": "card3" },
      x: 16,
      y: 16,
      width: 96,
      height: 22,
      props: { cornerRadius: 4, fill: "#FFFFFF" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 3 Category Text",
      parent: { "$ref": "card3" },
      text: "CONFERENCE",
      x: 24,
      y: 21,
      props: { fill: "#7C3AED", fontSize: 10, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 3 Badge Seats",
      parent: { "$ref": "card3" },
      x: 268,
      y: 16,
      width: 92,
      height: 22,
      props: { cornerRadius: 4, fill: "#FEF2F2" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 3 Seats Text",
      parent: { "$ref": "card3" },
      text: "Limited Seats",
      x: 276,
      y: 21,
      props: { fill: "#B91C1C", fontSize: 10, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 3 Title",
      parent: { "$ref": "card3" },
      text: "Southeast Asia Youth Leadership Forum",
      x: 16,
      y: 140,
      props: { fill: "#0F172A", fontSize: 15, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 3 Organizer",
      parent: { "$ref": "card3" },
      text: "ASEAN Youth Organization (AYO)",
      x: 16,
      y: 168,
      props: { fill: "#475569", fontSize: 12, fontStyle: "Medium" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 3 Verified Pill",
      parent: { "$ref": "card3" },
      x: 16,
      y: 192,
      width: 110,
      height: 20,
      props: { cornerRadius: 4, fill: "#ECFDF5" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 3 Verified Text",
      parent: { "$ref": "card3" },
      text: "✓ Verified Partner",
      x: 24,
      y: 196,
      props: { fill: "#047857", fontSize: 10, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 3 Date & Venue",
      parent: { "$ref": "card3" },
      text: "📅 Dec 05, 2026 • Assembly Hall & Stream",
      x: 16,
      y: 224,
      props: { fill: "#64748B", fontSize: 11 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 3 Divider",
      parent: { "$ref": "card3" },
      x: 16,
      y: 256,
      width: 344,
      height: 1,
      props: { fill: "#F1F5F9" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 3 Fee",
      parent: { "$ref": "card3" },
      text: "Certificate Incl.",
      x: 16,
      y: 276,
      props: { fill: "#0F172A", fontSize: 12, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Card 3 CTA",
      parent: { "$ref": "card3" },
      x: 246,
      y: 268,
      width: 114,
      height: 32,
      props: { cornerRadius: 6, fill: "#059669" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Card 3 CTA Text",
      parent: { "$ref": "card3" },
      text: "View Details",
      x: 268,
      y: 276,
      props: { fill: "#FFFFFF", fontSize: 11, fontStyle: "Bold" }
    }
  },

  // --- SECONDARY SECTION: FEATURED ORGANIZATIONS (Y = 564) ---
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Section Orgs Title",
      parent: { "$ref": "root" },
      text: "Featured Student Organizations",
      x: 48,
      y: 564,
      props: { fill: "#0F172A", fontSize: 18, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Section Orgs Link",
      parent: { "$ref": "root" },
      text: "Explore all 120+ student clubs ➔",
      x: 1024,
      y: 566,
      props: { fill: "#059669", fontSize: 12, fontStyle: "Bold" }
    }
  },

  // Org 1 Card (x=48)
  {
    command: "node.create",
    as: "org1",
    params: {
      type: "frame",
      name: "Org Card 1",
      parent: { "$ref": "root" },
      x: 48,
      y: 600,
      width: 376,
      height: 96,
      props: {
        cornerRadius: 10,
        fill: "#FFFFFF",
        stroke: "#E2E8F0",
        strokeWeight: 1
      }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Org 1 Logo Box",
      parent: { "$ref": "org1" },
      x: 16,
      y: 16,
      width: 48,
      height: 48,
      props: { cornerRadius: 8, fill: "#ECFDF5", stroke: "#A7F3D0", strokeWeight: 1 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Org 1 Logo Text",
      parent: { "$ref": "org1" },
      text: "ITB",
      x: 28,
      y: 32,
      props: { fill: "#047857", fontSize: 12, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Org 1 Name",
      parent: { "$ref": "org1" },
      text: "BEM KM ITB",
      x: 76,
      y: 20,
      props: { fill: "#0F172A", fontSize: 14, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Org 1 Meta",
      parent: { "$ref": "org1" },
      text: "Institut Teknologi Bandung • 3,200 Members",
      x: 76,
      y: 42,
      props: { fill: "#64748B", fontSize: 11 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Org 1 Follow Btn",
      parent: { "$ref": "org1" },
      x: 76,
      y: 64,
      width: 68,
      height: 22,
      props: { cornerRadius: 4, fill: "#F1F5F9", stroke: "#E2E8F0", strokeWeight: 1 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Org 1 Follow Label",
      parent: { "$ref": "org1" },
      text: "Follow",
      x: 92,
      y: 68,
      props: { fill: "#0F172A", fontSize: 11, fontStyle: "Medium" }
    }
  },

  // Org 2 Card (x=452)
  {
    command: "node.create",
    as: "org2",
    params: {
      type: "frame",
      name: "Org Card 2",
      parent: { "$ref": "root" },
      x: 452,
      y: 600,
      width: 376,
      height: 96,
      props: {
        cornerRadius: 10,
        fill: "#FFFFFF",
        stroke: "#E2E8F0",
        strokeWeight: 1
      }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Org 2 Logo Box",
      parent: { "$ref": "org2" },
      x: 16,
      y: 16,
      width: 48,
      height: 48,
      props: { cornerRadius: 8, fill: "#EFF6FF", stroke: "#BFDBFE", strokeWeight: 1 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Org 2 Logo Text",
      parent: { "$ref": "org2" },
      text: "UI",
      x: 32,
      y: 32,
      props: { fill: "#1D4ED8", fontSize: 12, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Org 2 Name",
      parent: { "$ref": "org2" },
      text: "BEM Universitas Indonesia",
      x: 76,
      y: 20,
      props: { fill: "#0F172A", fontSize: 14, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Org 2 Meta",
      parent: { "$ref": "org2" },
      text: "Universitas Indonesia • 4,800 Members",
      x: 76,
      y: 42,
      props: { fill: "#64748B", fontSize: 11 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Org 2 Follow Btn",
      parent: { "$ref": "org2" },
      x: 76,
      y: 64,
      width: 68,
      height: 22,
      props: { cornerRadius: 4, fill: "#F1F5F9", stroke: "#E2E8F0", strokeWeight: 1 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Org 2 Follow Label",
      parent: { "$ref": "org2" },
      text: "Follow",
      x: 92,
      y: 68,
      props: { fill: "#0F172A", fontSize: 11, fontStyle: "Medium" }
    }
  },

  // Org 3 Card (x=856)
  {
    command: "node.create",
    as: "org3",
    params: {
      type: "frame",
      name: "Org Card 3",
      parent: { "$ref": "root" },
      x: 856,
      y: 600,
      width: 376,
      height: 96,
      props: {
        cornerRadius: 10,
        fill: "#FFFFFF",
        stroke: "#E2E8F0",
        strokeWeight: 1
      }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Org 3 Logo Box",
      parent: { "$ref": "org3" },
      x: 16,
      y: 16,
      width: 48,
      height: 48,
      props: { cornerRadius: 8, fill: "#FDF2F8", stroke: "#FBCFE8", strokeWeight: 1 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Org 3 Logo Text",
      parent: { "$ref": "org3" },
      text: "UGM",
      x: 26,
      y: 32,
      props: { fill: "#BE185D", fontSize: 11, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Org 3 Name",
      parent: { "$ref": "org3" },
      text: "BEM KM UGM",
      x: 76,
      y: 20,
      props: { fill: "#0F172A", fontSize: 14, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Org 3 Meta",
      parent: { "$ref": "org3" },
      text: "Universitas Gadjah Mada • 3,900 Members",
      x: 76,
      y: 42,
      props: { fill: "#64748B", fontSize: 11 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Org 3 Follow Btn",
      parent: { "$ref": "org3" },
      x: 76,
      y: 64,
      width: 68,
      height: 22,
      props: { cornerRadius: 4, fill: "#F1F5F9", stroke: "#E2E8F0", strokeWeight: 1 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Org 3 Follow Label",
      parent: { "$ref": "org3" },
      text: "Follow",
      x: 92,
      y: 68,
      props: { fill: "#0F172A", fontSize: 11, fontStyle: "Medium" }
    }
  },

  // --- FOOTER (Y = 730 to 850) ---
  {
    command: "node.create",
    params: {
      type: "rectangle",
      name: "Footer Divider",
      parent: { "$ref": "root" },
      x: 48,
      y: 730,
      width: 1184,
      height: 1,
      props: { fill: "#E2E8F0" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Footer Brand",
      parent: { "$ref": "root" },
      text: "ORGANICE",
      x: 48,
      y: 756,
      props: { fill: "#0F172A", fontSize: 13, fontStyle: "Bold" }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Footer Copyright",
      parent: { "$ref": "root" },
      text: "© 2026 Organice. Uniting student organizations, communities, and sponsors.",
      x: 48,
      y: 778,
      props: { fill: "#94A3B8", fontSize: 11 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Footer Link 1",
      parent: { "$ref": "root" },
      text: "Privacy Policy",
      x: 870,
      y: 756,
      props: { fill: "#64748B", fontSize: 11 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Footer Link 2",
      parent: { "$ref": "root" },
      text: "Terms of Service",
      x: 970,
      y: 756,
      props: { fill: "#64748B", fontSize: 11 }
    }
  },
  {
    command: "node.create",
    params: {
      type: "text",
      name: "Footer Link 3",
      parent: { "$ref": "root" },
      text: "Community Guidelines",
      x: 1084,
      y: 756,
      props: { fill: "#64748B", fontSize: 11 }
    }
  }
];

const outputPath = path.join(__dirname, 'organice-rebuild-commands.json');
fs.writeFileSync(outputPath, JSON.stringify(commands, null, 2), 'utf-8');
console.log(`Generated ${commands.length} commands to ${outputPath}`);
