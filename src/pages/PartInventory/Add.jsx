import React, { useState, useEffect } from "react";
import {
  message,
  Table,
  Tag,
  Button,
  Space,
  Card,
  Popover,
  Checkbox,
  Input,
} from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { carIntakeAPI, assetTagsAPI } from "../../utils/api";
import TitleBox from "../../components/TitleBox";
import getStatusColor from "../../utils/statusColors";
import PageContentWrapper from "../../components/PageContentWrapper";
import { useNavigate } from "react-router-dom";
import PickupTypeTag from "../../components/CarIntake/PickupTypeTag";

const PartInventoryAdd = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [carIntakes, setCarIntakes] = useState([]);
  const [searchValue, setSearchValue] = useState("");
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  // ------------------ navigation ------------------

  const openInventoryPage = (record) => {
    if (!record?.partDetails) {
      message.error("No parts found for this record");
      return;
    }

    navigate("/inventory/add", {
      state: { record },
    });
  };

  // ------------------ columns ------------------

  const allColumns = [
    {
      title: "S. No.",
      key: "srNo",
      fixed: "left",
      width: 70,
      render: (_, __, index) =>
        (pagination.current - 1) * pagination.pageSize + index + 1,
    },
    {
      title: "VIN No.",
      dataIndex: "vin",
      key: "vin",
      fixed: "left",
      width: 200,
    },
    {
      title: "Make",
      dataIndex: ["carDetails", "make"],
      key: "make",
      width: 120,
      render: (v) => v || "N/A",
    },
    {
      title: "Model",
      dataIndex: ["carDetails", "model"],
      key: "model",
      width: 120,
      render: (v) => v || "N/A",
    },
    {
      title: "Year",
      dataIndex: ["carDetails", "year"],
      key: "year",
      width: 80,
      render: (v) => v || "N/A",
    },
    {
      title: "Color",
      dataIndex: ["carDetails", "color"],
      key: "color",
      width: 120,
      render: (v) => v || "N/A",
    },
    {
      // You Pull and We Pull cars both get asset tags on Add To Inventory.
      title: "Pickup Type",
      dataIndex: ["kyc", "pickupType"],
      key: "pickupType",
      width: 120,
      render: (v) => (v ? <PickupTypeTag value={v} /> : "N/A"),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 150,
      render: (status) => (
        <Tag color={getStatusColor(status)}>{status || "Intake"}</Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      fixed: "right",
      width: 160,
      render: (_, record) => (
        <Button
          size="small"
          type="primary"
          onClick={() => openInventoryPage(record)}
        >
          Add To Inventory
        </Button>
      ),
    },
  ];

  // ------------------ column visibility ------------------

  const getColKey = (c) => c.key || c.dataIndex?.[0] || "";
  const [visibleColumns, setVisibleColumns] = useState(
    allColumns.map(getColKey)
  );

  const displayedColumns = allColumns.filter((c) =>
    visibleColumns.includes(getColKey(c))
  );

  // ------------------ data fetch ------------------

  const fetchCarIntakes = async (page = pagination.current, limit = pagination.pageSize, search = searchValue) => {
    setLoading(true);
    try {
      const res = await carIntakeAPI.getAll({
        page,
        limit,
        status: "payment-done",
        search,
        forInventory: true,
      });

      const data = res.data || res;

      setCarIntakes(data.carIntakes || []);
      if (data.pagination) {
        setPagination({
          current: data.pagination.page,
          pageSize: data.pagination.limit,
          total: data.pagination.total,
        });
      }
    } catch (e) {
      message.error(
        e?.response?.data?.error || "Failed to fetch car intakes"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCarIntakes();
  }, [pagination.current, pagination.pageSize]);

  // ------------------ UI ------------------

  return (
    <>
      <TitleBox
        title="Add Inventory"
        routes={["Scrap Yard", "Inventory"]}
        current="Add Inventory"
      />

      <PageContentWrapper>
        <Card
          title="Car Lists"
          extra={
            <Popover
              placement="bottomRight"
              content={
                // One column per line (a list), with Select All / Clear,
                // the same as the Inventory Lists column chooser.
                <div style={{ maxWidth: 320 }}>
                  <div style={{ marginBottom: 8, fontWeight: 600 }}>Columns</div>
                  <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                    <Button size="small" onClick={() => setVisibleColumns(allColumns.map(getColKey))}>
                      Select All
                    </Button>
                    <Button size="small" onClick={() => setVisibleColumns([])}>
                      Clear
                    </Button>
                  </div>
                  <div style={{ maxHeight: 300, overflow: "auto" }}>
                    {allColumns.map((col) => {
                      const key = getColKey(col);
                      return (
                        <div key={key} style={{ marginBottom: 6 }}>
                          <Checkbox
                            checked={visibleColumns.includes(key)}
                            onChange={(e) =>
                              setVisibleColumns((prev) =>
                                e.target.checked
                                  ? [...prev, key]
                                  : prev.filter((k) => k !== key)
                              )
                            }
                          >
                            {col.title}
                          </Checkbox>
                        </div>
                      );
                    })}
                  </div>
                </div>
              }
            >
              <Button>Columns</Button>
            </Popover>
          }
        >
          <Space.Compact style={{ marginBottom: 16, maxWidth: 600 }}>
            <Input
              placeholder="Search VIN / Make / Model"
              value={searchValue}
              allowClear
              onChange={(e) => {
                const value = e.target.value;
                setSearchValue(value);
                // Cleared (the "x" or emptied by hand): show the full list
                // again without having to press Search (QA 076).
                if (!value.trim() && searchValue.trim()) {
                  fetchCarIntakes(1, pagination.pageSize, "");
                }
              }}
              onPressEnter={() => fetchCarIntakes(1, pagination.pageSize)}
            />
            <Button
              icon={<SearchOutlined />}
              type="primary"
              onClick={() => fetchCarIntakes(1, pagination.pageSize)}
            >
              Search
            </Button>
          </Space.Compact>

          <Table
            columns={displayedColumns}
            dataSource={carIntakes}
            loading={loading}
            rowKey={(r) => r._id || r.vin}
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: pagination.total,
              showSizeChanger: true,
              showQuickJumper: true,
            }}
            onChange={(p) =>
              setPagination({
                current: p.current,
                pageSize: p.pageSize,
                total: pagination.total,
              })
            }
            bordered
            size="small"
          />
        </Card>
      </PageContentWrapper>
    </>
  );
};

export default PartInventoryAdd;
