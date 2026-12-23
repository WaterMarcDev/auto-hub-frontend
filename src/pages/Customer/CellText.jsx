import React from "react";
import { Tooltip } from "antd";

// Table cell text that never overflows: one line, "..." and the full text
// in a tooltip.
const CellText = ({ text, maxWidth = 200, children }) => {
  if (!text) return children ?? "N/A";
  return (
    <Tooltip
      title={text}
      placement="topLeft"
      // Inside a table the tooltip belongs to the cell, so it moves and is
      // clipped with the scrolling rows instead of floating over the page.
      getPopupContainer={(node) => node.closest("td") || document.body}
    >
      <span
        style={{
          display: "inline-block",
          maxWidth,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          verticalAlign: "middle",
        }}
      >
        {children ?? text}
      </span>
    </Tooltip>
  );
};

export default CellText;
