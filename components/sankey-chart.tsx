"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef } from "react";
import * as d3 from "d3";
import { sankey as d3Sankey, sankeyLinkHorizontal } from "d3-sankey";

const statusColors: Record<string, string> = {
  Saved: "#9ca3af",
  Applied: "#3b82f6",
  "Phone Screen": "#eab308",
  Interview: "#a855f7",
  Offer: "#22c55e",
  Accepted: "#10b981",
  Rejected: "#ef4444",
};

type App = {
  id: string;
  company: string;
  role: string;
  source: string | null;
  status: string;
};

export default function SankeyChart({ applications }: { applications: App[] }) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || applications.length === 0) return;

    const dark = document.documentElement.classList.contains("dark");
    const linkColor = dark ? "#4b5563" : "#d1d5db";
    const textColor = dark ? "#d1d5db" : "#374151";

    const width = svgRef.current.clientWidth;
    const height = 400;

    const sources = [...new Set(applications.map((a) => a.source || "Unknown"))];
    const statuses = [...new Set(applications.map((a) => a.status))];

    const nodes = [
      ...sources.map((s) => ({ name: s, category: "source" as const })),
      ...statuses.map((s) => ({ name: s, category: "status" as const })),
    ];

    const links: { source: number; target: number; value: number }[] = [];
    for (const source of sources) {
      for (const status of statuses) {
        const count = applications.filter((a) => (a.source || "Unknown") === source && a.status === status).length;
        if (count > 0) {
          links.push({
            source: nodes.findIndex((n) => n.name === source),
            target: nodes.findIndex((n) => n.name === status),
            value: count,
          });
        }
      }
    }

    const sankey = d3Sankey()
      .nodeWidth(20)
      .nodePadding(12)
      .extent([[20, 20], [width - 20, height - 20]]);

    const { nodes: sankeyNodes, links: sankeyLinks } = sankey({
      nodes: nodes.map((n) => ({ ...n })) as any,
      links: links.map((l) => ({ ...l })) as any,
    }) as any;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const g = svg.append("g");

    g.append("g")
      .selectAll("path")
      .data(sankeyLinks)
      .join("path")
      .attr("d", sankeyLinkHorizontal() as any)
      .attr("fill", "none")
      .attr("stroke", linkColor)
      .attr("stroke-opacity", 0.5)
      .attr("stroke-width", (d: any) => Math.max(1, d.width!));

    g.append("g")
      .selectAll("rect")
      .data(sankeyNodes)
      .join("rect")
      .attr("x", (d: any) => d.x0!)
      .attr("y", (d: any) => d.y0!)
      .attr("width", (d: any) => d.x1! - d.x0!)
      .attr("height", (d: any) => d.y1! - d.y0!)
      .attr("fill", (d: any) => {
        if (d.category === "source") return "#6366f1";
        return statusColors[d.name] || "#9ca3af";
      })
      .attr("stroke", "#000")
      .attr("stroke-opacity", 0.1);

    g.append("g")
      .selectAll("text")
      .data(sankeyNodes)
      .join("text")
      .attr("x", (d: any) => (d.x0! < width / 2 ? d.x1! + 6 : d.x0! - 6))
      .attr("y", (d: any) => (d.y0! + d.y1!) / 2)
      .attr("dy", "0.35em")
      .attr("text-anchor", (d: any) => (d.x0! < width / 2 ? "start" : "end"))
      .attr("font-size", "12px")
      .attr("fill", textColor)
      .text((d: any) => `${d.name} (${(d as any).value || 0})`);

  }, [applications]);

  if (applications.length === 0) {
    return (
      <div className="rounded-lg border p-8 text-center text-gray-400 dark:border-gray-700 dark:text-gray-500">
        Add applications to see your Sankey diagram
      </div>
    );
  }

  return (
    <div className="rounded-lg border dark:border-gray-700 dark:bg-gray-900 p-4">
      <h2 className="mb-4 text-lg font-semibold dark:text-white">Pipeline Flow</h2>
      <svg ref={svgRef} width="100%" height="400" className="overflow-visible" />
    </div>
  );
}
