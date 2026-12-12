"use client";

import { areaGroups, type Areas, can } from "@/lib/areas";

type Props = {
  /** Areas of the person choosing. They can't give more than they have. */
  own: Areas;
  value: Areas;
  onChange: (value: Areas) => void;
};

export function AreaPicker({ own, value, onChange }: Props) {
  return (
    <div className="area-picker">
      {own === null && (
        <label className="check toggle">
          <input
            type="checkbox"
            role="switch"
            checked={value === null}
            onChange={(event) =>
              onChange(event.target.checked ? null : ["bookings", "calendar"])
            }
          />
          Full access
        </label>
      )}
      {value !== null &&
        areaGroups.map((group) => {
          const offered = group.areas.filter((area) => can(own, area.key));
          if (offered.length === 0) return null;
          return (
            <fieldset key={group.name} className="checks">
              <legend>{group.name}</legend>
              {offered.map((area) => (
                <label key={area.key} className="check">
                  <input
                    type="checkbox"
                    checked={value.includes(area.key)}
                    onChange={(event) =>
                      onChange(
                        event.target.checked
                          ? [...value, area.key]
                          : value.filter((key) => key !== area.key),
                      )
                    }
                  />
                  {area.label}
                </label>
              ))}
            </fieldset>
          );
        })}
      {value?.includes("access") && (
        <p className="muted">With Access they can invite others, but only to areas they have themselves</p>
      )}
    </div>
  );
}
