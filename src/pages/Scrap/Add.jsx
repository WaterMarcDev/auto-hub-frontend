import React from "react";
import { Card, Alert } from "antd";
import { Link } from "react-router-dom";
import TitleBox from "../../components/TitleBox";

/**
 * Scrap a Car → Add New.
 *
 * Cars are scrapped through the workflow
 *   Car Inventory for Scrap → Ready To Scrap → Move To Scrapped (extract elements)
 * so this page only explains it. The "Bulk Upload Scraped" Excel import was
 * removed from here (the server route POST /api/car-intake/bulk-upload-scraped
 * still exists, unused by the CRM).
 */
const AddScrap = () => (
  <div>
    <TitleBox
      title="Scrap Car"
      routes={["Scrap Yard", "Scrap a Car"]}
      current={"Scrap Car"}
    />

    <div className="container-fluid">
      <div className="page-content-wrapper">
        <Card title={<span>Scrap a Car</span>}>
          <Alert
            type="info"
            showIcon
            message="How to scrap a car"
            description={
              <ol style={{ margin: "8px 0 0", paddingLeft: 20 }}>
                <li>
                  Admin / Manager: <Link to="/car-inventory">Car Inventory for Scrap</Link> → <strong>Ready To Scrap</strong>
                </li>
                <li>
                  Scraper / Admin: <Link to="/ready-to-scrap">Ready To Scrap</Link> → <strong>Move To Scrapped</strong> and
                  enter the extracted elements
                </li>
                <li>
                  The car then appears in <Link to="/scrap-list">Scrap Car Lists</Link> with its elements
                </li>
              </ol>
            }
          />
        </Card>
      </div>
    </div>
  </div>
);

export default AddScrap;
