"use client";

import { useEffect, useId, useRef, useState } from "react";

import { ArrowDown, ArrowUp, Trash } from "@/components/icons";

import type { Field } from "./sections";

export type Values = Record<string, unknown>;

type FieldsProps = {
  fields: Field[];
  values: Values;
  imageBase: string;
  onChange: (next: Values) => void;
};

export function Fields({ fields, values, imageBase, onChange }: FieldsProps) {
  const shown = fields.filter(({ when }) => !when || when.is.includes(String(values[when.field])));
  return shown.map((field) => (
    <FieldInput
      key={field.name}
      field={field}
      value={values[field.name]}
      imageBase={imageBase}
      onChange={(value) => onChange({ ...values, [field.name]: value })}
    />
  ));
}

type InputProps<F = Field, V = unknown> = {
  field: F;
  value: V;
  imageBase: string;
  onChange: (value: V) => void;
};

function FieldInput({ field, value, imageBase, onChange }: InputProps) {
  const hintId = useId();
  const described = field.hint ? hintId : undefined;
  const hint = field.hint && (
    <span id={hintId} className="muted">
      {field.hint}
    </span>
  );

  switch (field.kind) {
    case "toggle":
      return (
        <label className="check toggle">
          <input
            type="checkbox"
            role="switch"
            checked={value as boolean}
            onChange={(event) => onChange(event.target.checked)}
          />
          {field.label}
        </label>
      );
    case "checks": {
      const chosen = value as string[];
      return (
        <fieldset className="checks">
          <legend>{field.label}</legend>
          {field.options.map(([key, label]) => (
            <label key={key} className="check">
              <input
                type="checkbox"
                checked={chosen.includes(key)}
                onChange={() =>
                  // Flip this one and keep the options' own order.
                  onChange(
                    field.options
                      .map(([option]) => option)
                      .filter((option) => chosen.includes(option) !== (option === key)),
                  )
                }
              />
              {label}
            </label>
          ))}
        </fieldset>
      );
    }
    case "image":
      return (
        <ImageInput field={field} value={value as string | null} imageBase={imageBase} onChange={onChange} />
      );
    case "list":
      return (
        <ListInput field={field} value={value as Values[]} imageBase={imageBase} onChange={onChange} />
      );
    case "select":
      return (
        <label>
          {field.label}
          <select value={value as string} onChange={(event) => onChange(event.target.value)}>
            {field.options.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      );
    case "area":
      return (
        <label>
          {field.label}
          <textarea
            rows={field.rows ?? 3}
            value={value as string}
            required={!field.optional}
            aria-describedby={described}
            onChange={(event) => onChange(event.target.value)}
          />
          {hint}
        </label>
      );
    case "number":
    case "price": {
      const price = field.kind === "price";
      // An empty number field holds null; `required` stops it from being saved.
      return (
        <label className="narrow">
          {price ? field.label : `${field.label}, ${field.unit}`}
          <input
            type="number"
            min={price ? 0 : field.min}
            max={price ? 10_000 : field.max}
            step={price ? "0.01" : 1}
            required={!price}
            value={(value as number | null) ?? ""}
            aria-describedby={described}
            onChange={(event) =>
              onChange(event.target.value === "" ? null : event.target.valueAsNumber)
            }
          />
          {hint}
        </label>
      );
    }
    default:
      return (
        <label className={field.kind === "date" ? "narrow" : undefined}>
          {field.label}
          <input
            type={field.kind}
            value={value as string}
            required={field.kind !== "date" && !field.optional}
            aria-describedby={described}
            onChange={(event) => onChange(event.target.value)}
          />
          {hint}
        </label>
      );
  }
}

const uploadErrors: Record<number, string> = {
  401: "You are signed out. Reload the page",
  413: "This image is over 4 MB",
  415: "Use a JPEG, PNG or WebP image",
};

function ImageInput({ field, value, imageBase, onChange }: InputProps<Field, string | null>) {
  const [status, setStatus] = useState<string | null>(null);
  // An upload can finish after more typing. The newest onChange keeps those edits.
  const change = useRef(onChange);
  useEffect(() => {
    change.current = onChange;
  });

  async function upload(file: File) {
    setStatus("Uploading");
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch("/api/admin/images", { method: "POST", body });
      if (!response.ok) {
        setStatus(uploadErrors[response.status] ?? "Upload failed. Try again");
        return;
      }
      const { key } = (await response.json()) as { key: string };
      change.current(key);
      setStatus("Uploaded. Save to publish it");
    } catch {
      setStatus("Upload failed. Try again");
    }
  }

  return (
    <div className="image-field">
      {value && <img src={imageBase + value} alt={`${field.label} preview`} />}
      <label>
        {field.label}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) upload(file);
            event.target.value = "";
          }}
        />
        {field.hint && <span className="muted">{field.hint}</span>}
      </label>
      {value && (
        <button type="button" className="text-button" onClick={() => onChange(null)}>
          Remove {field.label.toLowerCase()}
        </button>
      )}
      <p role="status" className="muted">
        {status}
      </p>
    </div>
  );
}

function ListInput({
  field,
  value,
  imageBase,
  onChange,
}: InputProps<Field & { kind: "list" }, Values[]>) {
  // Folded items start closed, except the one just added.
  const [added, setAdded] = useState<string | null>(null);
  const move = (from: number, to: number) => {
    const next = [...value];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };

  return (
    <fieldset className="list-field">
      <legend>{field.label}</legend>
      {field.hint && <p className="muted">{field.hint}</p>}
      {value.length === 0 && <p className="muted">None yet</p>}
      {value.map((item, index) => {
        const name = String(item.name ?? item.title ?? item.text ?? "") || `${field.itemName} ${index + 1}`;
        const status = field.status ? field.status(item) : item.visible === false && "hidden";
        const inputs = (
          <div className="item-fields">
            <Fields
              fields={field.fields}
              values={item}
              imageBase={imageBase}
              onChange={(next) => onChange(value.map((old, i) => (i === index ? next : old)))}
            />
          </div>
        );
        return (
          <div key={field.withId ? String(item.id) : index} className="list-item">
            {field.withId ? (
              <details open={item.id === added || undefined}>
                <summary>
                  {name}
                  {status && (
                    <span className="muted" suppressHydrationWarning>
                      {" "}
                      ({status})
                    </span>
                  )}
                </summary>
                {inputs}
              </details>
            ) : (
              inputs
            )}
            <div className="item-tools">
              <button
                type="button"
                className="button secondary icon"
                aria-label={`Move ${name} up`}
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
              >
                <ArrowUp />
              </button>
              <button
                type="button"
                className="button secondary icon"
                aria-label={`Move ${name} down`}
                disabled={index === value.length - 1}
                onClick={() => move(index, index + 1)}
              >
                <ArrowDown />
              </button>
              <button
                type="button"
                className="button secondary icon"
                aria-label={`Remove ${name}`}
                onClick={() => onChange(value.filter((_, i) => i !== index))}
              >
                <Trash />
              </button>
            </div>
          </div>
        );
      })}
      <button
        type="button"
        className="button secondary small"
        onClick={() => {
          const id = crypto.randomUUID();
          setAdded(id);
          onChange([...value, field.withId ? { id, ...field.blank } : { ...field.blank }]);
        }}
      >
        Add {field.itemName}
      </button>
    </fieldset>
  );
}
