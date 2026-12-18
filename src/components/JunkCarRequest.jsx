import { useRef, useState } from "react";
import { Form, Input, Button, Row, Col, message } from "antd";
import api, { vinAPI } from "../utils/api";
import { emailRule, normalizeEmail } from "../utils/email";
import { normalizePhone, usPhoneRule, US_PHONE_PLACEHOLDER, US_PHONE_MAX_LENGTH } from "../utils/phone";
import { yearRule, leadNameRules, LEAD_NAME_MAX_LENGTH, cleanText } from "../utils/leadFormRules";
import NumericInput from "./NumericInput";
import { vinRule, normalizeVin, MAX_YEAR } from "./inventory/fieldRules";
import { noOnlySpacesRule } from "../utils/descriptionLimit";

// Same limits as the server (junkCar.controller.js: JUNK_CAR_TEXT_LIMITS /
// JUNK_CAR_CRM_LIMITS / MAX_LOCATION_LENGTH).
const LIMITS = {
    email: 100,
    make: 50,
    model: 50,
    engineOrVin: 17,
    condition: 50,
    location: 200,
};

const maxRule = (max, label) => ({ max, message: `${label} can be at most ${max} characters` });

// VIN (optional): a real VIN, exactly 17 letters and digits, with no I, O or
// Q (never used in VINs). Same rule as the Master Parts VIN: capitals, and
// characters that cannot be in a VIN are dropped as they are typed. A full VIN
// is then decoded like the Car Intake VIN decoder (see vinDecodeRule below).
const engineOrVinRule = vinRule;
const toEngineOrVin = (value) => (typeof value === "string" ? normalizeVin(value) : value);
const FULL_VIN = /^[A-HJ-NPR-Z0-9]{17}$/;
const VIN_UNAVAILABLE = "The VIN could not be checked right now. Try again, or leave the VIN blank.";

const JunkCarRequest = (props) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const submittingRef = useRef(false);

    // VIN decoder (same NHTSA lookup and checks as the Car Intake VIN step,
    // but nothing is saved to Car Intake). One lookup per VIN: the result is
    // kept, except when the service could not be reached (so it is retried).
    const vinChecks = useRef(new Map());
    const [vinInfo, setVinInfo] = useState(null); // { vin, text, warning }
    const currentVin = Form.useWatch("engineOrVin", form);

    const checkVin = (vin) => {
        let pending = vinChecks.current.get(vin);
        if (!pending) {
            pending = vinAPI
                .decode(vin)
                .then((res) => ({ ok: true, ...res.data }))
                .catch((err) => {
                    const status = err.response?.status;
                    const unavailable = !status || status >= 500;
                    if (unavailable) vinChecks.current.delete(vin);
                    return {
                        ok: false,
                        message: unavailable
                            ? VIN_UNAVAILABLE
                            : err.response?.data?.error || "Invalid VIN: it could not be decoded to a vehicle. Please check the VIN.",
                    };
                });
            vinChecks.current.set(vin, pending);
        }
        return pending;
    };

    // A full VIN must decode to a vehicle, otherwise the request can't be
    // submitted (the server checks this again).
    const vinDecodeRule = {
        validator: async (_, value) => {
            const vin = String(value || "");
            if (!FULL_VIN.test(vin)) return;
            const result = await checkVin(vin);
            if (!result.ok) throw new Error(result.message);
        },
    };

    // When a full VIN is entered: decode it, show the vehicle, and fill in
    // Year / Make / Model from it (like Car Intake fills the car details).
    const handleVinChange = (vin) => {
        setVinInfo(null);
        if (!FULL_VIN.test(vin || "")) return;
        checkVin(vin).then((result) => {
            if (!result.ok || form.getFieldValue("engineOrVin") !== vin) return;
            const vehicle = result.vehicle || {};
            const fill = {};
            if (vehicle.make) fill.make = vehicle.make.slice(0, LIMITS.make);
            if (vehicle.model) fill.model = vehicle.model.slice(0, LIMITS.model);
            if (Number.isInteger(vehicle.year) && vehicle.year >= 1900 && vehicle.year <= MAX_YEAR) {
                fill.year = String(vehicle.year);
            }
            form.setFieldsValue(fill);
            setVinInfo({
                vin,
                text: [vehicle.year, vehicle.make, vehicle.model, vehicle.trim].filter(Boolean).join(" "),
                warning: result.warning,
            });
            if (result.warning) {
                message.warning(`VIN decoded with a warning: ${result.warning}`);
            } else {
                message.success("VIN details fetched successfully!");
            }
        });
    };

    // Saved only when Submit is pressed (no autosave while typing, so an
    // unfinished request never appears in the list or the badge count), as one
    // request: further clicks are ignored until it finishes, so only one
    // message is shown. Requests added here (in the CRM) are tagged "offline";
    // the website form gets "website" from the backend.
    const handleSubmit = async (values) => {
        if (submittingRef.current) return; // one click = one request
        submittingRef.current = true;
        setLoading(true);
        try {
            const payload = {
                name: cleanText(values.name),
                email: cleanText(values.email),
                phone: cleanText(values.phone),
                year: values.year ? parseInt(values.year, 10) : undefined,
                make: cleanText(values.make),
                model: cleanText(values.model),
                engineOrVin: cleanText(values.engineOrVin),
                condition: cleanText(values.condition),
                location: cleanText(values.location),
                source: "offline",
            };
            Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);

            const res = await api.post("/junk-car", payload);
            if (!res.data?.success) {
                message.error(res.data?.message || "Something went wrong");
                return;
            }
            message.success("Credentials added successfully");

            form.resetFields();
            setVinInfo(null);

            // by shiva
            if (props.onSuccess) {
                props.onSuccess();
            }
        } catch (err) {
            console.error(err);
            message.error(err.response?.data?.message || err.message || "Something went wrong");
        } finally {
            submittingRef.current = false;
            setLoading(false);
        }
    };

    return (
        <div style={{ padding: "20px" }}>
            <h2>Add Junk Car</h2>

            <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit}
                onValuesChange={(changed) => {
                    if ("engineOrVin" in changed) handleVinChange(changed.engineOrVin);
                }}
            >
                <Row gutter={[16, 16]}>
                    <Col xs={24} sm={12} md={8}>
                        {/* Optional; Name, Phone or Email is needed. */}
                        <Form.Item
                            name="name"
                            label="Name"
                            dependencies={["phone", "email"]}
                            rules={leadNameRules}
                        >
                            <Input placeholder="Enter name" maxLength={LEAD_NAME_MAX_LENGTH} showCount />
                        </Form.Item>
                    </Col>

                    <Col xs={24} sm={12} md={8}>
                            <Form.Item
                                name="email"
                                label="Email"
                                normalize={normalizeEmail}
                                rules={[emailRule, maxRule(LIMITS.email, "Email")]}
                            >
                                <Input placeholder="Enter email" maxLength={LIMITS.email} />
                            </Form.Item>
                    </Col>

                    <Col xs={24} sm={12} md={8}>
                        <Form.Item
                            name="phone"
                            label="Phone"
                            normalize={normalizePhone}
                            rules={[usPhoneRule]}
                        >
                            <Input placeholder={US_PHONE_PLACEHOLDER} maxLength={US_PHONE_MAX_LENGTH} inputMode="tel" />
                        </Form.Item>
                    </Col>

                    <Col xs={24} sm={12} md={8}>
                        {/* 4 digits, 1900 to the current year (no future years). */}
                        <Form.Item
                            name="year"
                            label="Year"
                            rules={[yearRule]}
                        >
                            <NumericInput
                                decimals={false}
                                placeholder="e.g. 2013"
                                maxLength={4}
                                errorMessage="Enter digits only"
                            />
                        </Form.Item>
                    </Col>

                    <Col xs={24} sm={12} md={8}>
                        <Form.Item
                            name="make"
                            label="Make"
                            rules={[noOnlySpacesRule("Make"), maxRule(LIMITS.make, "Make")]}
                        >
                            <Input placeholder="Toyota, Honda..." maxLength={LIMITS.make} />
                        </Form.Item>
                    </Col>

                    <Col xs={24} sm={12} md={8}>
                         <Form.Item
                            name="model"
                            label="Model"
                            rules={[noOnlySpacesRule("Model"), maxRule(LIMITS.model, "Model")]}
                        >
                            <Input placeholder="Civic, Corolla..." maxLength={LIMITS.model} />
                        </Form.Item>
                    </Col>

                    <Col xs={24} sm={12} md={8}>
                        {/* Exactly 17 letters and digits, no I / O / Q; other characters are removed as typed.
                            A full VIN is decoded (like Car Intake) and must be a real vehicle. */}
                        <Form.Item
                            name="engineOrVin"
                            label="VIN Number"
                            normalize={toEngineOrVin}
                            rules={[engineOrVinRule, maxRule(LIMITS.engineOrVin, "VIN"), vinDecodeRule]}
                            hasFeedback={FULL_VIN.test(currentVin || "")}
                            extra={
                                vinInfo && vinInfo.vin === currentVin
                                    ? `Vehicle: ${vinInfo.text}${vinInfo.warning ? " (decoded with a warning)" : ""}`
                                    : undefined
                            }
                        >
                            <Input placeholder="17-character VIN (optional)" maxLength={LIMITS.engineOrVin} showCount />
                        </Form.Item>
                    </Col>

                    <Col xs={24} sm={12} md={8}>
                        <Form.Item
                            name="condition"
                            label="Condition"
                            rules={[noOnlySpacesRule("Condition"), maxRule(LIMITS.condition, "Condition")]}
                        >
                            <Input placeholder="e.g. Running, Not Running" maxLength={LIMITS.condition} />
                        </Form.Item>
                    </Col>

                    <Col xs={24} sm={12} md={8}>
                        <Form.Item
                            name="location"
                            label="Location"
                            rules={[noOnlySpacesRule("Location"), maxRule(LIMITS.location, "Location")]}
                        >
                            <Input placeholder="Pickup location (optional)" maxLength={LIMITS.location} showCount />
                        </Form.Item>
                    </Col>
                </Row>

                <Col xs={24}>
                    <Form.Item>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={loading}
                            disabled={loading}
                            style={{ maxWidth: 200 }}
                        >
                            Submit Request
                        </Button>
                    </Form.Item>
                </Col>
            </Form>
        </div>
    );
};

export default JunkCarRequest;
