import React, { useState } from "react";
import { Spin } from "antd";

// Signature shown in the "Signature Preview" popups. The image stays hidden
// (spinner shown) until it has loaded, so opening another row's signature
// never shows the previous one first. Use with key={src} so each signature
// gets a fresh image.
const SignaturePreviewImage = ({ src }) => {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (failed) return <div style={{ textAlign: "center" }}>Could not load the signature</div>;

  return (
    <>
      {!loaded && (
        <div style={{ padding: 24, textAlign: "center" }}>
          <Spin />
        </div>
      )}
      <img
        src={src}
        alt="Signature"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        style={{
          maxWidth: "100%",
          maxHeight: "60vh",
          background: "#fff",
          display: loaded ? "inline-block" : "none",
        }}
      />
    </>
  );
};

export default SignaturePreviewImage;
