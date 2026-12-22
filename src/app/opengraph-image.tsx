import { ImageResponse } from 'next/og';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#F5F6F1',
          color: '#0C1712',
          padding: '64px',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <svg width="56" height="56" viewBox="0 0 16 16" shapeRendering="crispEdges">
            <rect x="7" y="1" width="2" height="5" fill="#F59E0B" />
            <rect x="6" y="2" width="4" height="3" fill="#FCD34D" />
            <rect x="1" y="2" width="2" height="4" fill="#10B981" />
            <rect x="2" y="4" width="3" height="3" fill="#059669" />
            <rect x="13" y="2" width="2" height="4" fill="#10B981" />
            <rect x="11" y="4" width="3" height="3" fill="#059669" />
            <rect x="3" y="8" width="10" height="2" fill="#043927" />
            <rect x="7" y="7" width="2" height="3" fill="#10B981" />
            <rect x="4" y="10" width="2" height="4" fill="#043927" />
            <rect x="7" y="10" width="2" height="4" fill="#043927" />
            <rect x="10" y="10" width="2" height="4" fill="#043927" />
            <rect x="3" y="14" width="10" height="1" fill="#043927" />
          </svg>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '26px', fontWeight: 700, color: '#043927' }}>
              OrgaNice
            </span>
            <span style={{ fontSize: '16px', color: '#4B5E54' }}>
              Event &amp; Partner Coordination Network
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '980px' }}>
          <div
            style={{
              width: '72px',
              height: '6px',
              borderRadius: '999px',
              backgroundColor: '#059669',
            }}
          />
          <h1
            style={{
              margin: 0,
              fontSize: '54px',
              lineHeight: 1.12,
              fontWeight: 800,
              color: '#0C1712',
            }}
          >
            Where organizations, promoters, and committees run events together.
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: '24px',
              lineHeight: 1.4,
              color: '#4B5E54',
            }}
          >
            Shared public event pages, consent-based partner confirmation, and organizing committee sign-ups.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '24px',
            fontSize: '18px',
            fontWeight: 600,
            color: '#043927',
          }}
        >
          <span>Organizations</span>
          <span>Promoters &amp; Sponsors</span>
          <span>Organizing Committees</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
