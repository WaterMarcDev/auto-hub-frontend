import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Table,
  Button,
  Space,
  Input,
  InputNumber,
  Select,
  Modal,
  Form,
  DatePicker,
  message,
  Popconfirm,
  Tag,
  Tooltip,
} from "antd";
import {
  PlusOutlined,
  SearchOutlined,
  PrinterOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  UserAddOutlined,
  FileTextOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import TitleBox from "../../components/TitleBox";
import PageContentWrapper from "../../components/PageContentWrapper";
import NumericInput from "../../components/NumericInput";
import ScrapPurchaseService from "../../services/scrapPurchaseService";
import { normalizePhone, US_PHONE_REGEX, US_PHONE_MESSAGE, US_PHONE_PLACEHOLDER, US_PHONE_MAX_LENGTH } from "../../utils/phone";
import { noOnlySpacesRule } from "../../utils/descriptionLimit";

const { Option } = Select;

// Predefined material options per the module's intent, plus a free "Other".
const MATERIAL_OPTIONS = [
  "Iron",
  "Metal",
  "Aluminium",
  "Copper",
  "Steel",
  "Other",
];

const MATERIAL_UNITS = "lb";

// Input limits (mirrored in the backend scrapPurchase / scrapPurchaseSeller
// controllers). Weight and price take at most 2 decimals. Weight is at most
// 15,000 lb (every weight in the CRM); price per lb has no maximum.
const MAX_WEIGHT_LBS = 15000;
const MAX_TOTAL = 10000000;
const MAX_DECIMALS = 2;
const MAX_MATERIAL_NAME = 100;
const MAX_NOTE = 50;
const MAX_SELLER_NAME = 30;
const MAX_SELLER_PHONE = 25;

const fmtLimit = (n) => Number(n).toLocaleString("en-US");

// Payment date may be today or earlier, never a future day.
const isFutureDay = (d) => Boolean(d) && dayjs(d).isAfter(dayjs(), "day");

// Why `text` breaks the limits (too many decimals / above max), or null.
const numberLimitError = (text, max, label) => {
  const clean = String(text ?? "").replace(/,/g, "");
  const frac = clean.includes(".") ? clean.split(".")[1] : "";
  if (frac.length > MAX_DECIMALS) {
    return `${label} can have at most ${MAX_DECIMALS} decimal places`;
  }
  if (Number(clean) > max) return `${label} cannot be more than ${fmtLimit(max)}`;
  return null;
};

const showLimitWarning = (text) =>
  message.warning({ content: text, key: "scrap-purchase-limit" });

// Key/paste guards for number boxes: block input that would exceed `max` or
// add a third decimal digit (antd InputNumber only rounds on blur).
const limitGuards = (max, label) => ({
  onKeyDown: (e) => {
    if (e.defaultPrevented || e.key.length > 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!/^[\d.]$/.test(e.key)) return;
    const el = e.currentTarget;
    const cur = String(el.value ?? "");
    const start = el.selectionStart ?? cur.length;
    const end = el.selectionEnd ?? cur.length;
    const err = numberLimitError(cur.slice(0, start) + e.key + cur.slice(end), max, label);
    if (err) {
      e.preventDefault();
      showLimitWarning(err);
    }
  },
  onPaste: (e) => {
    if (e.defaultPrevented) return;
    const el = e.currentTarget;
    const cur = String(el.value ?? "");
    const start = el.selectionStart ?? cur.length;
    const end = el.selectionEnd ?? cur.length;
    const pasted = e.clipboardData?.getData("text")?.trim() ?? "";
    const err = numberLimitError(cur.slice(0, start) + pasted + cur.slice(end), max, label);
    if (err) {
      e.preventDefault();
      showLimitWarning(err);
    }
  },
});

const WEIGHT_GUARDS = limitGuards(MAX_WEIGHT_LBS, "Weight (lb)");
const PRICE_GUARDS = limitGuards(Infinity, "Price per lb ($)"); // decimals only
const TOTAL_GUARDS = limitGuards(MAX_TOTAL, "Grand total ($)");

// Single-line text with ellipsis; full text in a tooltip.
const EllipsisText = ({ text, maxWidth = 220 }) => (
  <Tooltip title={text}>
    <span
      style={{
        display: "inline-block",
        maxWidth,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        verticalAlign: "bottom",
      }}
    >
      {text}
    </span>
  </Tooltip>
);

// Errors use one key: clicking Create / Save again replaces the message
// instead of stacking a new one each time.
const ERROR_MSG_KEY = "scrap-purchase-error";

// A record's material lines (older records have only the top-level fields).
const recordLines = (r) =>
  Array.isArray(r?.items) && r.items.length
    ? r.items
    : [{ materialName: r?.materialName, weightLbs: r?.weightLbs, pricePerLb: r?.pricePerLb }];

// Total weight of all materials of a record (null when none is known).
const recordTotalWeight = (r) => {
  const known = recordLines(r).filter((it) => it.weightLbs != null && it.weightLbs !== "");
  if (!known.length) return null;
  return Number(known.reduce((acc, it) => acc + Number(it.weightLbs || 0), 0).toFixed(2));
};

// Calculate a single material line total. Kept at module scope so it is stable
// (no re-creation per render) and reused for display, validation and payload.
const lineTotalOf = (item) => {
  const weight = Number(item?.weightLbs || 0);
  const rate = Number(item?.pricePerLb || 0);
  return Number((weight * rate).toFixed(2));
};

// True when the stored line total differs from weight × rate (a manual override).
const isLineOverridden = (item) => {
  const stored = item?.totalAmount;
  if (stored === undefined || stored === null || stored === "") return false;
  return Math.abs(Number(stored) - lineTotalOf(item)) > 0.009;
};

const ScrapPurchase = () => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null); // record being edited (null = create)

  const [customers, setCustomers] = useState([]);
  const selectedSupplierId = Form.useWatch("supplier", form);

  // "+ New Seller" sub-modal state. Uses its own form so the main Scrap
  // Purchase form values are never disturbed while creating a seller.
  const [sellerForm] = Form.useForm();
  const [sellerModalOpen, setSellerModalOpen] = useState(false);
  const [savingSeller, setSavingSeller] = useState(false);

  // ── Multi-material line items ─────────────────────────────────────────────
  // One entry per selected material. This is the canonical source of truth for
  // the row inputs and is converted to the backend items[] array on save.
  const [items, setItems] = useState([]);
  // Materials currently selected in the multi-select (kept in sync with items).
  const [selectedMaterials, setSelectedMaterials] = useState([]);
  // Any non-standard material names found on a legacy/edited record, so they
  // remain selectable and display correctly.
  const [customOptions, setCustomOptions] = useState([]);

  // Grand total override state. When true the explicitly entered Grand Total is
  // authoritative and is never overwritten by the calculated sum.
  const [totalOverridden, setTotalOverridden] = useState(false);

  const materialOptions = Array.from(
    new Set([...MATERIAL_OPTIONS, ...customOptions])
  );

  const itemsTotal = Number(
    items.reduce((acc, it) => acc + lineTotalOf(it), 0).toFixed(2)
  );

  const fetchRecords = useCallback(
    async (page = pagination.current, pageSize = pagination.pageSize, q = search) => {
      setLoading(true);
      try {
        const data = await ScrapPurchaseService.getAll({
          page,
          limit: pageSize,
          search: q || undefined,
        });
        const list = data.records || data.purchases || [];
        setRecords(list);
        setPagination((prev) => ({
          ...prev,
          current: data.pagination?.current || page,
          pageSize: data.pagination?.pageSize || pageSize,
          total: data.pagination?.total ?? list.length,
        }));
      } catch (e) {
        message.error(e.message || "Failed to load scrap purchases");
      } finally {
        setLoading(false);
      }
    },
    [pagination.current, pagination.pageSize, search]
  );

  // Load sellers from the dedicated Scrap Purchase seller API. Search is
  // server-side and matches by seller name or phone.
  // The text the supplier list was last loaded for, and the latest request
  // (an older, slower search must not replace a newer list).
  const supplierSearchRef = useRef("");
  const supplierRequestRef = useRef(0);
  // Every seller seen so far, so the chosen supplier keeps its name even
  // when it is not in the list currently loaded.
  const knownSellersRef = useRef({});
  const rememberSellers = (list) => {
    (list || []).forEach((s) => {
      if (s && s._id) knownSellersRef.current[s._id] = s;
    });
  };

  const fetchCustomers = async (searchText = "") => {
    const text = String(searchText || "");
    supplierSearchRef.current = text;
    const requestId = ++supplierRequestRef.current;
    try {
      const params = {};
      if (text.trim()) params.search = text;
      const data = await ScrapPurchaseService.getSellers(params);
      if (requestId !== supplierRequestRef.current) return;
      rememberSellers(data.sellers);
      setCustomers(data.sellers || []);
    } catch (e) {
      console.error("Error fetching suppliers:", e);
    }
  };

  // After a search, selecting / clearing / closing the supplier box clears
  // the typed text, so load the full list again for the next time it opens.
  const resetSupplierSearch = () => {
    if (supplierSearchRef.current) fetchCustomers();
  };

  const openSellerModal = () => {
    sellerForm.resetFields();
    setSellerModalOpen(true);
  };

  const closeSellerModal = () => {
    // Only the seller sub-form is reset; the main Scrap Purchase form values
    // (materials, weights, rates, total, supplier, payment, note) are preserved.
    setSellerModalOpen(false);
    sellerForm.resetFields();
  };

  const handleSaveSeller = async () => {
    let values;
    try {
      values = await sellerForm.validateFields();
    } catch (e) {
      return; // inline validation errors already shown
    }

    const fullName = String(values.name || "")
      .trim()
      .replace(/\s+/g, " ");
    const phone = String(values.phone || "").trim();
    if (!fullName) {
      message.error({ content: "Enter the seller name", key: ERROR_MSG_KEY });
      return;
    }
    if (!US_PHONE_REGEX.test(phone)) {
      message.error({ content: US_PHONE_MESSAGE, key: ERROR_MSG_KEY });
      return;
    }

    setSavingSeller(true);
    try {
      // Store the seller in the dedicated ScrapPurchaseSeller collection.
      // The full name is stored verbatim — it is never split into parts and no
      // surname is ever fabricated.
      const created = await ScrapPurchaseService.createSeller({
        name: fullName,
        phone,
      });
      if (!created || !created._id) {
        throw new Error("Seller could not be created");
      }

      // Add to the dropdown without a refresh, then auto-select it. Existing
      // Scrap Purchase form values are untouched.
      rememberSellers([created]);
      setCustomers((prev) =>
        prev.some((c) => c._id === created._id)
          ? prev
          : [created, ...prev]
      );
      form.setFieldsValue({ supplier: created._id });
      setSellerModalOpen(false);
      sellerForm.resetFields();
      message.success("Seller created and selected");
    } catch (e) {
      message.error({
        content:
          e?.response?.data?.message ||
          e?.response?.data?.error ||
          e?.message ||
          "Failed to create seller",
        key: ERROR_MSG_KEY,
      });
    } finally {
      setSavingSeller(false);
    }
  };

  useEffect(() => {
    fetchRecords(1, pagination.pageSize, search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the Grand Total in sync with the sum of the line totals, unless the
  // operator has explicitly overridden it.
  useEffect(() => {
    if (!modalOpen) return;
    if (!totalOverridden) {
      form.setFieldsValue({ totalAmount: itemsTotal });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsTotal, totalOverridden, modalOpen]);

  const emptyItem = (materialName) => ({
    materialName,
    customName: undefined,
    weightLbs: undefined,
    pricePerLb: undefined,
    totalAmount: undefined,
  });

  const openCreate = () => {
    setEditing(null);
    setTotalOverridden(false);
    setCustomOptions([]);
    setSelectedMaterials(["Iron"]);
    setItems([emptyItem("Iron")]);
    form.resetFields();
    form.setFieldsValue({ totalAmount: 0, paymentDate: dayjs() });
    fetchCustomers();
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditing(record);
    // Keep the saved supplier's name even if it is not in the loaded list.
    if (record.supplier && typeof record.supplier === "object") rememberSellers([record.supplier]);

    // Prefer the canonical items[] array; fall back to the legacy top-level
    // fields for records created before items[] was sent.
    const raw =
      Array.isArray(record.items) && record.items.length
        ? record.items
        : [
            {
              materialName: record.materialName,
              weightLbs: record.weightLbs,
              pricePerLb: record.pricePerLb,
              totalAmount: record.totalAmount,
            },
          ];

    // Malformed/duplicate names are collapsed to a single row (data preserved
    // for the first occurrence) — duplicate materials are never shown twice.
    const seen = new Set();
    const loaded = [];
    raw.forEach((it) => {
      const name = (it.materialName || "Other").toString().trim() || "Other";
      if (seen.has(name)) return;
      seen.add(name);
      loaded.push({
        materialName: name,
        customName: undefined,
        weightLbs: it.weightLbs,
        pricePerLb: it.pricePerLb,
        totalAmount: it.totalAmount,
      });
    });

    const extras = loaded
      .map((it) => it.materialName)
      .filter((n) => n && !MATERIAL_OPTIONS.includes(n));
    setCustomOptions(Array.from(new Set(extras)));
    setSelectedMaterials(Array.from(new Set(loaded.map((it) => it.materialName))));
    setItems(loaded);

    form.setFieldsValue({
      totalAmount: record.totalAmount,
      supplier: record.supplier?._id || record.supplier || undefined,
      paymentMethod: record.paymentMethod,
      paymentDate: record.paymentDate ? dayjs(record.paymentDate) : dayjs(),
      note: record.note,
    });

    // Detect an existing Grand Total override so it is preserved on reload.
    const expected = Number(
      loaded.reduce((acc, it) => acc + lineTotalOf(it), 0).toFixed(2)
    );
    setTotalOverridden(
      Number(record.totalAmount || 0) > 0 &&
        Math.abs(Number(record.totalAmount) - expected) > 0.009
    );

    fetchCustomers();
    setModalOpen(true);
  };

  // Update a single row. Auto-managed line totals follow weight/rate changes;
  // a manually overridden line total is preserved.
  const updateItem = (index, patch) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== index) return it;
        const next = { ...it, ...patch };
        if (patch.weightLbs !== undefined || patch.pricePerLb !== undefined) {
          if (!isLineOverridden(it)) {
            next.totalAmount = lineTotalOf(next);
          }
        }
        return next;
      })
    );
  };

  // Add rows for newly selected materials; remove rows for deselected ones.
  // Existing rows (and any values already entered) are always preserved.
  const handleMaterialsChange = (selected) => {
    const unique = Array.from(new Set(selected || []));
    setSelectedMaterials(unique);
    setItems((prev) => {
      const byName = new Map(prev.map((it) => [it.materialName, it]));
      return unique.map((name) => byName.get(name) || emptyItem(name));
    });
  };

  // Resolve the stored material name, using the free-text value for "Other".
  const resolveMaterialName = (item) =>
    item.materialName === "Other"
      ? String(item.customName || "").trim()
      : String(item.materialName || "").trim();

  // Row-level validation (weight > 0, price >= 0, valid numerics).
  const validateItems = () => {
    const errs = [];
    const seen = new Set();
    items.forEach((it, idx) => {
      const name = resolveMaterialName(it);
      const label = name || `Row ${idx + 1}`;
      if (!name) errs.push(`Row ${idx + 1}: material name is required`);
      else {
        const key = name.toLowerCase();
        if (seen.has(key)) errs.push(`Duplicate material: ${name}`);
        seen.add(key);
      }

      const w = it.weightLbs;
      if (
        w === undefined ||
        w === null ||
        w === "" ||
        typeof w === "boolean" ||
        typeof w === "object" ||
        !Number.isFinite(Number(w)) ||
        Number(w) <= 0
      ) {
        errs.push(`${label}: weight must be a number greater than 0`);
      } else {
        const wErr = numberLimitError(w, MAX_WEIGHT_LBS, "weight (lb)");
        if (wErr) errs.push(`${label}: ${wErr}`);
      }

      const p = it.pricePerLb;
      if (
        p === undefined ||
        p === null ||
        p === "" ||
        typeof p === "boolean" ||
        typeof p === "object" ||
        !Number.isFinite(Number(p)) ||
        Number(p) < 0
      ) {
        errs.push(`${label}: price per lb must be 0 or greater`);
      } else {
        const pErr = numberLimitError(p, Infinity, "price per lb ($)");
        if (pErr) errs.push(`${label}: ${pErr}`);
      }

      if (name && name.length > MAX_MATERIAL_NAME) {
        errs.push(`Row ${idx + 1}: material name can be at most ${MAX_MATERIAL_NAME} characters`);
      }
      if (lineTotalOf(it) > MAX_TOTAL) {
        errs.push(`${label}: line total cannot be more than $${fmtLimit(MAX_TOTAL)}`);
      }
    });
    return errs;
  };

  const buildPayload = async () => {
    const values = await form.validateFields();

    const errs = validateItems();
    if (errs.length) {
      message.error({ content: errs[0], key: ERROR_MSG_KEY });
      // Throw a validation-shaped error so callers treat it as a form error.
      throw { errorFields: [{ name: "items", errors: errs }] };
    }

    // Each selected material becomes one line item — no double multiplication,
    // an explicit line override (legacy) always wins over weight × rate.
    const payloadItems = items.map((it) => {
      const weightLbs = Number(it.weightLbs || 0);
      const pricePerLb = Number(it.pricePerLb || 0);
      const calc = lineTotalOf(it);
      const totalAmount = isLineOverridden(it) ? Number(it.totalAmount) : calc;
      return {
        materialName: resolveMaterialName(it),
        description: "",
        weightLbs,
        pricePerLb,
        totalAmount,
      };
    });

    const itemsSum = Number(
      payloadItems.reduce((acc, it) => acc + Number(it.totalAmount || 0), 0).toFixed(2)
    );

    const enteredTotal = Number(values.totalAmount || 0);
    // Editable Grand Total override: keep the entered value when overridden (or
    // when the calculated sum is zero); otherwise persist the exact sum.
    const grandTotal =
      totalOverridden || itemsSum === 0 ? enteredTotal : itemsSum;
    if (grandTotal > MAX_TOTAL || itemsSum > MAX_TOTAL) {
      const msg = `Grand total cannot be more than $${fmtLimit(MAX_TOTAL)}`;
      message.error({ content: msg, key: ERROR_MSG_KEY });
      throw { errorFields: [{ name: "totalAmount", errors: [msg] }] };
    }

    const first = payloadItems[0];

    return {
      // Top-level fields retained as compatibility/mirror fields for existing
      // records and existing UI behavior (mirrors the first line item).
      materialName: first.materialName,
      weightLbs: first.weightLbs,
      pricePerLb: first.pricePerLb,
      totalAmount: grandTotal,
      // Canonical line-item representation. items[] is authoritative for the
      // backend normalization and for printing.
      items: payloadItems,
      supplier: values.supplier || undefined,
      paymentMethod: values.paymentMethod || undefined,
      paymentDate: values.paymentDate ? values.paymentDate.toISOString() : undefined,
      note: (typeof values.note === "string" ? values.note.trim() : values.note) || undefined,
    };
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      const payload = await buildPayload();
      if (editing) {
        await ScrapPurchaseService.update(editing._id, payload);
        message.success("Scrap purchase updated");
      } else {
        const created = await ScrapPurchaseService.create(payload);
        // Purchased material is added to Element Hub stock by the backend.
        const posted = created?.elementHubPosted || [];
        if (created?.elementHubError) {
          message.warning(`Scrap purchase created, but ${created.elementHubError}`);
        } else if (posted.length) {
          message.success(
            `Scrap purchase created — added to Element Hub: ${posted
              .map((p) => `${p.elementName} ${p.amount} lb`)
              .join(", ")}`
          );
        } else {
          message.success("Scrap purchase created");
        }
      }
      setModalOpen(false);
      fetchRecords(1, pagination.pageSize, search);
    } catch (e) {
      if (e && e.errorFields) return; // form validation error
      message.error({ content: e.message || "Failed to save scrap purchase", key: ERROR_MSG_KEY });
    } finally {
      setSaving(false);
    }
  };

  // Print always persists the latest edits first, then renders from the DB.
  // This is the anti-stale-state guarantee.
  const handlePrint = async (record) => {
    try {
      let id = record._id;
      // If the modal is open on this same record and has edits, save them first.
      if (modalOpen && editing && String(editing._id) === String(record._id)) {
        const payload = await buildPayload();
        await ScrapPurchaseService.update(record._id, payload);
        id = record._id;
      }
      const url = ScrapPurchaseService.printUrl(id);
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      iframe.src = url;
      document.body.appendChild(iframe);
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 60000);
    } catch (e) {
      if (e && e.errorFields) {
        message.warning("Please fix the form fields before printing");
        return;
      }
      message.error(e.message || "Failed to print");
    }
  };

  const handleDelete = async (record) => {
    try {
      await ScrapPurchaseService.remove(record._id);
      message.success("Scrap purchase deleted");
      fetchRecords(pagination.current, pagination.pageSize, search);
    } catch (e) {
      message.error(e.message || "Failed to delete");
    }
  };

  // Material names for a list row (multi-material aware, legacy-safe).
  const recordMaterialNames = (r) => {
    if (Array.isArray(r.items) && r.items.length) {
      return r.items.map((it) => it.materialName || "Scrap Material");
    }
    return [r.materialName || "Scrap Material"];
  };

  const columns = [
    {
      title: "Bill #",
      key: "billNumber",
      width: 120,
      render: (_, r) =>
        r.billNumber ? `${r.billPrefix || "SP"}-${String(r.billNumber).padStart(7, "0")}` : "N/A",
    },
    {
      title: "Material",
      dataIndex: "materialName",
      key: "materialName",
      render: (_, r) => (
        <Space size={4} wrap>
          {recordMaterialNames(r).map((name, i) => (
            <Tag color="blue" key={`${name}-${i}`}>
              <EllipsisText text={name} maxWidth={160} />
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: `Weight (${MATERIAL_UNITS})`,
      dataIndex: "weightLbs",
      key: "weightLbs",
      align: "right",
      // Sum of every material's weight; with several materials each
      // material's weight shows on hover.
      render: (_, r) => {
        const total = recordTotalWeight(r);
        if (total == null) return "N/A";
        const lines = recordLines(r);
        const text = total.toLocaleString("en-US");
        if (lines.length < 2) return text;
        return (
          <Tooltip
            title={lines.map((it, i) => (
              <div key={i}>
                {it.materialName || "Scrap Material"}: {Number(it.weightLbs || 0).toLocaleString("en-US")}
              </div>
            ))}
          >
            <span style={{ borderBottom: "1px dotted" }}>{text}</span>
          </Tooltip>
        );
      },
    },
    {
      title: "Rate / lb",
      dataIndex: "pricePerLb",
      key: "pricePerLb",
      align: "right",
      // One rate when all materials share it; otherwise "Varies" with each
      // material's rate on hover.
      render: (_, r) => {
        const lines = recordLines(r);
        const rates = [...new Set(lines.map((it) => Number(it.pricePerLb || 0).toFixed(2)))];
        if (rates.length < 2) return `$${rates[0] || "0.00"}`;
        return (
          <Tooltip
            title={lines.map((it, i) => (
              <div key={i}>
                {it.materialName || "Scrap Material"}: ${Number(it.pricePerLb || 0).toFixed(2)}
              </div>
            ))}
          >
            <span style={{ borderBottom: "1px dotted" }}>Varies</span>
          </Tooltip>
        );
      },
    },
    {
      title: "Total",
      dataIndex: "totalAmount",
      key: "totalAmount",
      align: "right",
      render: (v) => (
        <strong>${Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
      ),
    },
    {
      title: "Supplier",
      key: "supplier",
      render: (_, r) => {
        const s = r.supplier || r.supplierSnapshot;
        if (!s) return "N/A";
        const name =
          s.name || [s.firstName, s.lastName].filter(Boolean).join(" ");
        return name ? <EllipsisText text={name} /> : "N/A";
      },
    },
    {
      title: "Payment",
      dataIndex: "paymentMethod",
      key: "paymentMethod",
      render: (v) => (v ? <EllipsisText text={v} maxWidth={140} /> : "N/A"),
    },
    {
      // The note shows only on hover (an icon in the row), so a long note
      // never stretches the table.
      title: "Note",
      dataIndex: "note",
      key: "note",
      align: "center",
      width: 80,
      render: (v) =>
        v && String(v).trim() ? (
          <Tooltip
            title={<span style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{v}</span>}
            overlayStyle={{ maxWidth: 320 }}
          >
            <Tag icon={<FileTextOutlined />} color="blue" style={{ cursor: "pointer", marginInlineEnd: 0 }}>
              View
            </Tag>
          </Tooltip>
        ) : (
          "N/A"
        ),
    },
    {
      title: "Date",
      dataIndex: "paymentDate",
      key: "paymentDate",
      render: (v) => (v ? dayjs(v).format("MMM DD, YYYY") : "N/A"),
    },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 150,
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="Print Bill">
            <Button
              type="text"
              icon={<PrinterOutlined />}
              onClick={() => handlePrint(record)}
            />
          </Tooltip>
          <Tooltip title="Edit / Edit Bill">
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => openEdit(record)}
            />
          </Tooltip>
          <Popconfirm
            title="Delete this scrap purchase?"
            onConfirm={() => handleDelete(record)}
            okText="Delete"
            okButtonProps={{ danger: true }}
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <PageContentWrapper>
      <TitleBox
        title="Scrap Material Purchase"
        routes={["Scrap Material Purchase"]}
        current="Lists"
      />

      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          marginBottom: 16,
          flexWrap: "wrap",
        }}
      >
        <Space.Compact style={{ width: "100%", maxWidth: 600 }} size="middle">
          <Input
            allowClear
            placeholder="Search by material, supplier, or note"
            value={search}
            onChange={(e) => {
              const value = e.target.value;
              setSearch(value);
              // Clearing the box (the allowClear "x" or deleting all text)
              // reloads the unfiltered list right away. The new value is
              // passed explicitly because `search` state is not updated yet.
              if (!value) fetchRecords(1, pagination.pageSize, "");
            }}
            onPressEnter={() => fetchRecords(1, pagination.pageSize, search)}
            prefix={<SearchOutlined />}
            style={{ width: "100%" }}
          />
          <Button
            type="primary"
            icon={<SearchOutlined />}
            onClick={() => fetchRecords(1, pagination.pageSize, search)}
          >
            Search
          </Button>
        </Space.Compact>

        <div style={{ display: "flex", gap: 8 }}>
          <Button icon={<ReloadOutlined />} onClick={() => fetchRecords()}>
            Refresh
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            New Purchase
          </Button>
        </div>
      </div>

      <Table
        rowKey="_id"
        loading={loading}
        columns={columns}
        dataSource={records}
        scroll={{ x: "max-content" }}
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
        }}
        onChange={(p) => fetchRecords(p.current, p.pageSize, search)}
      />

      {/* Create / Edit modal — fully editable before printing */}
      <Modal
        open={modalOpen}
        title={editing ? "Edit Scrap Purchase / Bill" : "New Scrap Purchase"}
        onCancel={() => setModalOpen(false)}
        onOk={handleSubmit}
        confirmLoading={saving}
        okText={editing ? "Save Changes" : "Create"}
        width={640}
        footer={[
          <Button key="cancel" onClick={() => setModalOpen(false)}>
            Cancel
          </Button>,
          editing ? (
            <Button
              key="print"
              icon={<PrinterOutlined />}
              onClick={() => handlePrint(editing)}
            >
              Save & Print Bill
            </Button>
          ) : null,
          <Button
            key="ok"
            type="primary"
            loading={saving}
            onClick={handleSubmit}
          >
            {editing ? "Save Changes" : "Create"}
          </Button>,
        ]}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="selectedMaterials"
            label="Material Type"
            rules={[
              {
                validator: () =>
                  selectedMaterials.length
                    ? Promise.resolve()
                    : Promise.reject(new Error("Select at least one material")),
              },
            ]}
          >
            <Select
              mode="multiple"
              allowClear
              placeholder="Select one or more materials"
              value={selectedMaterials}
              onChange={handleMaterialsChange}
              // Leading / trailing spaces in the search are ignored (" Iron"
              // finds Iron); any letter case.
              filterOption={(input, option) =>
                String(option?.value ?? "")
                  .toLowerCase()
                  .includes(String(input ?? "").trim().toLowerCase())
              }
            >
              {materialOptions.map((m) => (
                <Option key={m} value={m}>
                  {m}
                </Option>
              ))}
            </Select>
          </Form.Item>

          {/* One pricing card per selected material */}
          {items.map((it, index) => (
            <div
              key={it.materialName}
              style={{
                border: "1px solid #f0f0f0",
                borderRadius: 8,
                padding: "12px 12px 0",
                marginBottom: 12,
              }}
            >
              <div style={{ fontWeight: 600, marginBottom: 8 }}>
                {it.materialName === "Other" ? "Other material" : it.materialName}
              </div>

              {it.materialName === "Other" && (
                <Form.Item
                  label="Specify Material"
                  required
                  style={{ marginBottom: 12 }}
                >
                  <Input
                    value={it.customName}
                    maxLength={MAX_MATERIAL_NAME}
                    placeholder="e.g. Brass, Lead, Mixed Scrap"
                    onChange={(e) =>
                      updateItem(index, { customName: e.target.value })
                    }
                  />
                </Form.Item>
              )}

              <Space style={{ display: "flex" }} align="start">
                <Form.Item
                  label={`Weight (${MATERIAL_UNITS})`}
                  required
                  style={{ flex: 1, minWidth: 150 }}
                >
                  <NumericInput
                    mode="number"
                    min={0}
                    max={MAX_WEIGHT_LBS}
                    maxMessage={`Weight can be at most ${fmtLimit(MAX_WEIGHT_LBS)} lb`}
                    precision={MAX_DECIMALS}
                    step={0.01}
                    style={{ width: "100%" }}
                    value={it.weightLbs}
                    {...WEIGHT_GUARDS}
                    onChange={(v) => updateItem(index, { weightLbs: v })}
                  />
                </Form.Item>
                <Form.Item
                  label="Price / lb ($)"
                  required
                  style={{ flex: 1, minWidth: 150 }}
                >
                  <NumericInput
                    mode="number"
                    min={0}
                    precision={MAX_DECIMALS}
                    step={0.01}
                    errorMessage="Please enter a numeric price"
                    style={{ width: "100%" }}
                    value={it.pricePerLb}
                    {...PRICE_GUARDS}
                    onChange={(v) => updateItem(index, { pricePerLb: v })}
                  />
                </Form.Item>
                <Form.Item
                  label="Total Amount ($)"
                  tooltip="Calculated as Weight x Price/lb."
                  style={{ flex: 1, minWidth: 150 }}
                >
                  <InputNumber
                    min={0}
                    precision={2}
                    step={0.01}
                    style={{ width: "100%" }}
                    value={Number(it.totalAmount || 0)}
                    disabled
                  />
                </Form.Item>
              </Space>
            </div>
          ))}

          {/* One overall Grand Total for the complete purchase */}
          <Form.Item
            name="totalAmount"
            label="Grand Total ($)"
            tooltip="Sum of all material line totals. Edit to override the printed total."
            rules={[
              { required: true, message: "Enter grand total" },
              {
                type: "number",
                max: MAX_TOTAL,
                message: `Grand total cannot be more than $${fmtLimit(MAX_TOTAL)}`,
              },
            ]}
          >
            <NumericInput
              mode="number"
              min={0}
              max={MAX_TOTAL}
              precision={MAX_DECIMALS}
              step={0.01}
              errorMessage="Please enter a numeric amount"
              {...TOTAL_GUARDS}
              style={{ width: "100%" }}
              onChange={(v) => {
                const entered = Number(v || 0);
                setTotalOverridden(Math.abs(entered - itemsTotal) > 0.009);
              }}
            />
          </Form.Item>

          {totalOverridden && (
            <div style={{ marginTop: -8, marginBottom: 12, color: "#faad14" }}>
              Grand total manually overridden (calculated: ${itemsTotal.toFixed(2)})
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "flex-end",
              marginBottom: 24,
            }}
          >
            <Form.Item
              name="supplier"
              label="Supplier (Seller)"
              style={{ flex: 1, marginBottom: 0 }}
            >
              <Select
                showSearch
                allowClear
                placeholder="Search supplier"
                filterOption={false}
                onSearch={fetchCustomers}
                onSelect={resetSupplierSearch}
                onClear={resetSupplierSearch}
                onOpenChange={(open) => {
                  if (!open) resetSupplierSearch();
                }}
                loading={false}
              >
                {(selectedSupplierId &&
                !customers.some((c) => c._id === selectedSupplierId) &&
                knownSellersRef.current[selectedSupplierId]
                  ? [knownSellersRef.current[selectedSupplierId], ...customers]
                  : customers
                ).map((c) => (
                  <Option key={c._id} value={c._id} title={c.name || c.phone || c._id}>
                    {c.name || c.phone || c._id}
                  </Option>
                ))}
              </Select>
            </Form.Item>
            <Button icon={<UserAddOutlined />} onClick={openSellerModal}>
              New Seller
            </Button>
          </div>

          <Space style={{ display: "flex" }} align="start">
            <Form.Item name="paymentMethod" label="Payment Method" style={{ flex: 1, minWidth: 200 }}>
              <Select allowClear placeholder="Select method">
                <Option value="Cash">Cash</Option>
                <Option value="Check">Check</Option>
                <Option value="Bank Transfer">Bank Transfer</Option>
                <Option value="Other">Other</Option>
              </Select>
            </Form.Item>
            <Form.Item
              name="paymentDate"
              label="Payment Date"
              style={{ flex: 1, minWidth: 200 }}
              rules={[
                {
                  // Payment date cannot be in the future (also enforced by the
                  // backend). A legacy record that already has a future date
                  // can still be edited as long as the date is left unchanged.
                  validator: (_, value) => {
                    if (!value || !isFutureDay(value)) return Promise.resolve();
                    if (
                      editing?.paymentDate &&
                      dayjs(editing.paymentDate).isSame(value, "day")
                    ) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error("Payment date cannot be in the future"));
                  },
                },
              ]}
            >
              <DatePicker style={{ width: "100%" }} disabledDate={isFutureDay} />
            </Form.Item>
          </Space>

          <Form.Item
            name="note"
            label="Note"
            rules={[
              {
                max: MAX_NOTE,
                message: `Note can be at most ${MAX_NOTE} characters. Please shorten it.`,
              },
              noOnlySpacesRule("Note"),
            ]}
          >
            <Input.TextArea
              rows={2}
              maxLength={MAX_NOTE}
              showCount
              placeholder="Optional note for the bill"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add New Seller — only Name and Phone Number are collected. */}
      <Modal
        open={sellerModalOpen}
        title="Add New Seller"
        onCancel={closeSellerModal}
        width={420}
        footer={[
          <Button key="cancel" onClick={closeSellerModal}>
            Cancel
          </Button>,
          <Button
            key="save"
            type="primary"
            loading={savingSeller}
            onClick={handleSaveSeller}
          >
            Save Seller
          </Button>,
        ]}
      >
        <Form form={sellerForm} layout="vertical">
          <Form.Item
            name="name"
            label="Name"
            rules={[
              {
                validator: (_, value) =>
                  value && value.trim()
                    ? Promise.resolve()
                    : Promise.reject(new Error("Enter the seller name")),
              },
              {
                max: MAX_SELLER_NAME,
                message: `Seller name can be at most ${MAX_SELLER_NAME} characters`,
              },
            ]}
          >
            <Input
              maxLength={MAX_SELLER_NAME}
              showCount
              placeholder="e.g. Ramesh or Ramesh Kumar"
            />
          </Form.Item>
          <Form.Item
            name="phone"
            label="Phone Number"
            normalize={normalizePhone}
            rules={[
              {
                validator: (_, value) => {
                  if (!value || !String(value).trim()) {
                    return Promise.reject(new Error("Enter the phone number"));
                  }
                  if (!US_PHONE_REGEX.test(String(value))) {
                    return Promise.reject(new Error(US_PHONE_MESSAGE));
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <Input maxLength={US_PHONE_MAX_LENGTH} placeholder={US_PHONE_PLACEHOLDER} inputMode="tel" />
          </Form.Item>
        </Form>
      </Modal>
    </PageContentWrapper>
  );
};

export default ScrapPurchase;
