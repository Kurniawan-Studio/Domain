import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_CSP,
  PREVIEW_CSP,
  PREVIEW_SANDBOX_FLAGS,
  escapeAttribute,
  wrapPreviewDocument,
} from '../src/core/engine';

describe('preview sandbox policy', () => {
  it('runs scripts without ever granting the frame its own origin', () => {
    expect(PREVIEW_SANDBOX_FLAGS).toBe('allow-scripts');
    expect(PREVIEW_SANDBOX_FLAGS).not.toContain('allow-same-origin');
    expect(PREVIEW_SANDBOX_FLAGS).not.toContain('allow-top-navigation');
    expect(PREVIEW_SANDBOX_FLAGS).not.toContain('allow-popups');
    expect(PREVIEW_SANDBOX_FLAGS).not.toContain('allow-forms');
  });

  it('blocks every network destination inside the frame', () => {
    expect(PREVIEW_CSP).toContain("default-src 'none'");
    expect(PREVIEW_CSP).toContain("connect-src 'none'");
    expect(PREVIEW_CSP).toContain("form-action 'none'");
    expect(PREVIEW_CSP).toContain("base-uri 'none'");
    expect(PREVIEW_CSP).toContain("frame-src 'none'");
    expect(PREVIEW_CSP).toContain("object-src 'none'");
    expect(PREVIEW_CSP).toContain("img-src data: blob:");
    expect(PREVIEW_CSP).not.toContain('https:');
    expect(PREVIEW_CSP).not.toContain('http:');
  });

  it('never permits a plugin or worker to start', () => {
    expect(PREVIEW_CSP).toContain("media-src 'none'");
    expect(PREVIEW_CSP).toContain("worker-src 'none'");
    expect(PREVIEW_CSP).toContain("manifest-src 'none'");
  });
});

describe('document policy', () => {
  it('denies framing and loads scripts only from the app itself', () => {
    expect(DOCUMENT_CSP).toContain("frame-ancestors 'none'");
    expect(DOCUMENT_CSP).toContain("object-src 'none'");
    expect(DOCUMENT_CSP).toContain("base-uri 'self'");
    expect(DOCUMENT_CSP).toContain("script-src 'self' 'unsafe-inline'");
    expect(DOCUMENT_CSP).toContain("connect-src 'self'");
    expect(DOCUMENT_CSP).not.toContain('*');
  });

  it('still permits the sandboxed srcdoc frame to be created', () => {
    expect(DOCUMENT_CSP).toContain("frame-src 'self' blob: about:");
  });
});

describe('preview document assembly', () => {
  const policyMarker = 'Content-Security-Policy';

  it('injects the policy into an existing head', () => {
    const document_ = wrapPreviewDocument(
      '<!doctype html>\n<html>\n<head>\n<title>x</title>\n</head>\n<body></body>\n</html>',
    );

    expect(document_.indexOf(policyMarker)).toBeLessThan(document_.indexOf('<title>'));
    expect(document_).toContain('name="referrer" content="no-referrer"');
    expect(document_).toContain('<title>x</title>');
  });

  it('creates a head when the document only has an html tag', () => {
    const document_ = wrapPreviewDocument('<!doctype html><html lang="en"><body>hi</body></html>');

    expect(document_.indexOf(policyMarker)).toBeLessThan(document_.indexOf('<body>'));
    expect(document_).toContain('hi');
  });

  it('handles a fragment with no doctype at all', () => {
    const document_ = wrapPreviewDocument('<h1>bare</h1>');

    expect(document_.startsWith('<!doctype html>')).toBe(true);
    expect(document_).toContain(policyMarker);
    expect(document_).toContain('<h1>bare</h1>');
  });

  it('emits the policy as an attribute-safe meta tag', () => {
    const document_ = wrapPreviewDocument('<html><head></head><body></body></html>');

    expect(document_).toContain('<meta http-equiv="Content-Security-Policy" content="');
    expect(document_).toContain(`${escapeAttribute(PREVIEW_CSP)}" />`);
    expect(document_).not.toContain('</meta>');
  });
});

describe('attribute escaping', () => {
  it('neutralises markup metacharacters', () => {
    expect(escapeAttribute('a&b"c<d>e')).toBe('a&amp;b&quot;c&lt;d&gt;e');
    expect(escapeAttribute('plain')).toBe('plain');
  });
});
