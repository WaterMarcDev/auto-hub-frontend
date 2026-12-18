import React from "react";
import { Result, Button } from "antd";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

// Page only for some roles. The sidebar already hides the menu item from
// the other roles; this also stops them opening the page by typing its URL
// (e.g. Front Desk opening /ready-to-scrap). The roles are the same as the
// sidebar's, so nobody loses access to a page they can see in the menu.
const RoleRoute = ({ roles, children }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const role = String(user?.role || "").toLowerCase();

  if (roles.includes(role)) return children;

  return (
    <Result
      status="403"
      title="No access"
      subTitle="Your role does not have access to this page."
      extra={
        <Button type="primary" onClick={() => navigate("/")}>
          Go to Dashboard
        </Button>
      }
    />
  );
};

export default RoleRoute;
