import React, { useEffect, useRef } from 'react';
import ForceGraph from 'force-graph';
import { useNavigate } from 'react-router-dom';
import '../styles/Graph.css';

// Dark-surface categorical slots (dataviz skill palette) reused as a
// low→high connectivity progression: cool/quiet nodes stay blue, hub nodes
// (many connections) glow warmer — real signal, not decoration.
const BG_COLOR = '#050508';
const TIER_COLORS = ['#3987e5', '#1baf7a', '#eda100']; // blue -> aqua -> gold
const CENTER_COLOR = '#e34948'; // red slot — unmistakably "you are here"
const EDGE_COLOR = 'rgba(120, 170, 255, 0.45)';
const LABEL_COLOR = '#dfe6f5';

function truncate(text, max) {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function colorForDegree(degree, maxDegree) {
  if (maxDegree <= 0) return TIER_COLORS[0];
  const ratio = degree / maxDegree;
  if (ratio > 0.66) return TIER_COLORS[2];
  if (ratio > 0.33) return TIER_COLORS[1];
  return TIER_COLORS[0];
}

/**
 * Draggable, zoomable force-directed graph rendered with the vanilla
 * `force-graph` (canvas) library directly — its React wrapper
 * (react-force-graph-2d / react-kapsule) throws "Invalid hook call" under
 * React 19, so we drive the imperative API ourselves from a single effect.
 */
function GraphView({ nodes, links, centerId, height = 420 }) {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const graphRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const graph = ForceGraph()(el)
      .backgroundColor(BG_COLOR)
      .nodeRelSize(5)
      .linkColor(() => EDGE_COLOR)
      .linkWidth((l) => 0.6 + (l.similarity || 0.2) * 4)
      .cooldownTicks(80)
      .onNodeClick((node) => navigate(`/article/${node.id}`))
      .nodeCanvasObject((node, ctx, globalScale) => {
        const isCenter = node.id === centerId;
        const radius = isCenter ? 9 : 5 + (node.__degreeRatio || 0) * 3;
        const color = isCenter ? CENTER_COLOR : colorForDegree(node.__degree || 0, node.__maxDegree || 0);

        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = isCenter ? 18 : 10;
        ctx.beginPath();
        ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.restore();

        ctx.lineWidth = 1.2 / globalScale;
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.stroke();

        const fontSize = 11 / globalScale;
        ctx.font = `${fontSize}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = LABEL_COLOR;
        ctx.fillText(truncate(node.título, 24), node.x, node.y + radius + 2);
      })
      .nodePointerAreaPaint((node, color, ctx) => {
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.id === centerId ? 11 : 8, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
      });

    graph.width(el.clientWidth).height(height);
    // Defaults are tuned for big graphs — with only 1-3 nodes (common on the
    // article page) they don't separate, so labels overlap. Force it open.
    graph.d3Force('charge')?.strength(-220);
    graph.d3Force('link')?.distance(90).strength(0.6);
    graphRef.current = graph;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) graph.width(entry.contentRect.width);
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      graph._destructor?.();
      el.replaceChildren();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerId, height]);

  useEffect(() => {
    const degreeById = new Map();
    for (const link of links) {
      degreeById.set(link.source, (degreeById.get(link.source) || 0) + 1);
      degreeById.set(link.target, (degreeById.get(link.target) || 0) + 1);
    }
    const maxDegree = Math.max(1, ...degreeById.values());

    graphRef.current?.graphData({
      nodes: nodes.map((n) => ({
        ...n,
        __degree: degreeById.get(n.id) || 0,
        __degreeRatio: (degreeById.get(n.id) || 0) / maxDegree,
        __maxDegree: maxDegree,
      })),
      links: links.map((l) => ({ ...l })),
    });
  }, [nodes, links]);

  return <div className="graph-view" ref={containerRef} style={{ height }} />;
}

export default GraphView;
