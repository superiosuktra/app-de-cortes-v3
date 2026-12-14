/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { parseTimeToSeconds } from '../middleware/security.js';

interface XmlCutData {
  title: string;
  videoTitle?: string;
  videoUrl?: string;
  startTime: string;
  endTime: string;
  durationSeconds?: number;
  hook?: string;
  payoff?: string;
  partBadge?: string;
  sourceFilePath?: string;
}

function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates an industry-standard Adobe Premiere Pro / Final Cut Pro 7 XML (xmeml v5)
 * for importing timeline cuts, in/out marks, audio sync, and clip markers into Premiere Pro or DaVinci Resolve.
 */
export function generatePremiereXml(cut: XmlCutData): string {
  const fps = 30;
  const rawStart = parseTimeToSeconds(cut.startTime || '00:00');
  const rawEnd = parseTimeToSeconds(cut.endTime || '00:30');
  const startSec = Number.isNaN(rawStart) ? 0 : rawStart;
  const endSec = Number.isNaN(rawEnd) ? startSec + 30 : rawEnd;
  const durationSec = cut.durationSeconds || Math.max(1, endSec - startSec);

  const startFrame = Math.round(startSec * fps);
  const endFrame = Math.round(endSec * fps);
  const durationFrames = Math.round(durationSec * fps);

  const safeTitle = escapeXml(cut.title || 'Corte_Viral');
  const safeVideoTitle = escapeXml(cut.videoTitle || 'Origem_Podcast');
  const safePathUrl = escapeXml(cut.sourceFilePath || cut.videoUrl || 'file://localhost/source.mp4');
  const safeHook = cut.hook ? escapeXml(String(cut.hook).slice(0, 80)) : 'Início de Alto Impacto';
  const safePayoff = cut.payoff ? escapeXml(String(cut.payoff).slice(0, 80)) : 'Momento Viral';

  const hookMarkerFrame = Math.min(durationFrames, Math.round(3 * fps));
  const climaxMarkerFrame = Math.round(durationFrames * 0.65);

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="5">
  <sequence id="sequence-viral-1">
    <name>${safeTitle} (9x16)</name>
    <duration>${durationFrames}</duration>
    <rate>
      <timebase>${fps}</timebase>
      <ntsc>FALSE</ntsc>
    </rate>
    <media>
      <video>
        <format>
          <samplecharacteristics>
            <width>1080</width>
            <height>1920</height>
            <pixelaspectratio>square</pixelaspectratio>
            <rate>
              <timebase>${fps}</timebase>
              <ntsc>FALSE</ntsc>
            </rate>
          </samplecharacteristics>
        </format>
        <track>
          <clipitem id="clipitem-video-1">
            <name>${safeVideoTitle}</name>
            <duration>${endFrame}</duration>
            <rate>
              <timebase>${fps}</timebase>
              <ntsc>FALSE</ntsc>
            </rate>
            <start>0</start>
            <end>${durationFrames}</end>
            <in>${startFrame}</in>
            <out>${endFrame}</out>
            <file id="file-source-1">
              <name>${safeVideoTitle}.mp4</name>
              <pathurl>${safePathUrl}</pathurl>
              <rate>
                <timebase>${fps}</timebase>
                <ntsc>FALSE</ntsc>
              </rate>
              <duration>${endFrame + 300}</duration>
              <media>
                <video>
                  <samplecharacteristics>
                    <width>1920</width>
                    <height>1080</height>
                  </samplecharacteristics>
                </video>
                <audio>
                  <samplecharacteristics>
                    <depth>16</depth>
                    <samplerate>48000</samplerate>
                  </samplecharacteristics>
                  <channelcount>2</channelcount>
                </audio>
              </media>
            </file>
          </clipitem>
        </track>
      </video>
      <audio>
        <track>
          <clipitem id="clipitem-audio-1">
            <name>${safeVideoTitle} (Audio L)</name>
            <duration>${endFrame}</duration>
            <rate>
              <timebase>${fps}</timebase>
              <ntsc>FALSE</ntsc>
            </rate>
            <start>0</start>
            <end>${durationFrames}</end>
            <in>${startFrame}</in>
            <out>${endFrame}</out>
            <file id="file-source-1"/>
            <sourcetrack>
              <mediatype>audio</mediatype>
              <trackindex>1</trackindex>
            </sourcetrack>
          </clipitem>
        </track>
        <track>
          <clipitem id="clipitem-audio-2">
            <name>${safeVideoTitle} (Audio R)</name>
            <duration>${endFrame}</duration>
            <rate>
              <timebase>${fps}</timebase>
              <ntsc>FALSE</ntsc>
            </rate>
            <start>0</start>
            <end>${durationFrames}</end>
            <in>${startFrame}</in>
            <out>${endFrame}</out>
            <file id="file-source-1"/>
            <sourcetrack>
              <mediatype>audio</mediatype>
              <trackindex>2</trackindex>
            </sourcetrack>
          </clipitem>
        </track>
      </audio>
    </media>
    <marker>
      <comment>⚡ GANCHO INICIAL: ${safeHook}</comment>
      <in>0</in>
      <out>${hookMarkerFrame}</out>
    </marker>
    <marker>
      <comment>🔥 CLÍMAX / PAYOFF: ${safePayoff}</comment>
      <in>${climaxMarkerFrame}</in>
      <out>${climaxMarkerFrame + 30}</out>
    </marker>
  </sequence>
</xmeml>`;
}
