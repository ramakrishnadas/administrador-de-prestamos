"use client";

import React, { useMemo } from "react";
import { Frequency, PaymentDayRule } from "../lib/defintions";
import {
  formatDateString,
  generatePaymentDates,
  QUINCENAL_PRESETS,
  WEEKDAY_OPTIONS,
} from "../lib/helpers";

type PaymentDaysSelectorProps = {
  frequency: Frequency;
  fechaInicio: string;
  rule: PaymentDayRule;
  onChange: (nextRule: PaymentDayRule) => void;
  disabled?: boolean;
};

function parseLocalDate(yyyyMmDd: string): Date | null {
  const match = yyyyMmDd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const d = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    12,
    0,
    0
  );
  return isNaN(d.getTime()) ? null : d;
}

export default function PaymentDaysSelector({
  frequency,
  fechaInicio,
  rule,
  onChange,
  disabled = false,
}: PaymentDaysSelectorProps) {
  const startDate = useMemo(() => parseLocalDate(fechaInicio), [fechaInicio]);

  const firstPaymentInfo = useMemo(() => {
    if (!startDate) return null;
    const [firstDateStr] = generatePaymentDates(startDate, frequency, 1, rule);
    if (!firstDateStr) return null;
    const firstDate = parseLocalDate(firstDateStr);
    const diffDays = firstDate
      ? Math.round(
          (firstDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
        )
      : null;
    return {
      formatted: formatDateString(firstDateStr),
      diffDays,
    };
  }, [startDate, frequency, rule]);

  if (frequency === "mensual") {
    const startDay = startDate ? startDate.getDate() : null;
    return (
      <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-3.5 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-gray-700">
            Días de Pago
          </span>
          {firstPaymentInfo && (
            <span className="text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full">
              1ª cuota: {firstPaymentInfo.formatted}
            </span>
          )}
        </div>
        <p className="text-xs text-gray-500">
          {startDay
            ? `Automático: día ${startDay} de cada mes (según fecha de inicio).`
            : "Automático: según el día de la fecha de inicio."}
        </p>
      </div>
    );
  }

  if (frequency === "quincenal") {
    const currentDays: [number, number] =
      rule.type === "quincenal" ? rule.days : [1, 16];
    const skipFirst = rule.type === "quincenal" ? Boolean(rule.skipFirst) : false;
    const currentKey = `${currentDays[0]},${currentDays[1]}`;
    const isPreset = QUINCENAL_PRESETS.some((p) => p.value === currentKey);
    const selectValue = isPreset ? currentKey : "custom";

    const handlePresetChange = (val: string) => {
      if (val === "custom") {
        onChange({
          type: "quincenal",
          days: isPreset ? [2, 17] : currentDays,
          skipFirst,
        });
        return;
      }
      const preset = QUINCENAL_PRESETS.find((p) => p.value === val);
      if (preset) {
        onChange({
          type: "quincenal",
          days: [...preset.days] as [number, number],
          skipFirst,
        });
      }
    };

    const handleCustomDayChange = (index: 0 | 1, rawValue: string) => {
      const parsed = parseInt(rawValue, 10);
      if (isNaN(parsed)) return;
      if (index === 0) {
        const d1 = Math.max(1, Math.min(27, parsed));
        const d2 = Math.max(d1 + 1, Math.min(31, currentDays[1]));
        onChange({ type: "quincenal", days: [d1, d2], skipFirst });
      } else {
        const d2 = Math.max(currentDays[0] + 1, Math.min(31, parsed));
        onChange({ type: "quincenal", days: [currentDays[0], d2], skipFirst });
      }
    };

    return (
      <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-gray-700">
            Días de Pago (Quincenal)
          </label>
          {firstPaymentInfo && (
            <span className="text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full whitespace-nowrap">
              1ª cuota: {firstPaymentInfo.formatted}
              {firstPaymentInfo.diffDays !== null
                ? ` (${firstPaymentInfo.diffDays}d)`
                : ""}
            </span>
          )}
        </div>

        <select
          value={selectValue}
          disabled={disabled}
          onChange={(e) => handlePresetChange(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
        >
          {QUINCENAL_PRESETS.map((preset) => (
            <option key={preset.value} value={preset.value}>
              {preset.label}
            </option>
          ))}
          <option value="custom">Personalizado (elegir días)</option>
        </select>

        {selectValue === "custom" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-gray-600 mb-1">
                Primer día (1–27)
              </label>
              <input
                type="number"
                min={1}
                max={27}
                step={1}
                disabled={disabled}
                value={currentDays[0]}
                onChange={(e) => handleCustomDayChange(0, e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-black bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-gray-600 mb-1">
                Segundo día ({currentDays[0] + 1}–31)
              </label>
              <input
                type="number"
                min={currentDays[0] + 1}
                max={31}
                step={1}
                disabled={disabled}
                value={currentDays[1]}
                onChange={(e) => handleCustomDayChange(1, e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-black bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </div>
        )}

        <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={skipFirst}
            disabled={disabled}
            onChange={(e) =>
              onChange({
                type: "quincenal",
                days: currentDays,
                skipFirst: e.target.checked,
              })
            }
            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
          />
          <span className="text-xs leading-relaxed">
            <span className="font-semibold text-gray-800 block">
              Saltar primera fecha de pago
            </span>
            <span className="text-gray-500">
              Útil si la fecha de inicio está muy cerca del próximo día de pago
              (por ejemplo, si inicia el día 14 y se paga los días 1 y 16, al
              activar esta opción la cuota #1 pasará al día 1 del mes
              siguiente).
            </span>
          </span>
        </label>
      </div>
    );
  }

  // Semanal
  const currentWeekday =
    rule.type === "semanal"
      ? rule.weekday
      : startDate
      ? startDate.getDay()
      : 1;
  const skipFirst = rule.type === "semanal" ? Boolean(rule.skipFirst) : false;

  return (
    <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-gray-700">
          Día de Pago (Semanal)
        </label>
        {firstPaymentInfo && (
          <span className="text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full whitespace-nowrap">
            1ª cuota: {firstPaymentInfo.formatted}
            {firstPaymentInfo.diffDays !== null
              ? ` (${firstPaymentInfo.diffDays}d)`
              : ""}
          </span>
        )}
      </div>

      <select
        value={currentWeekday}
        disabled={disabled}
        onChange={(e) =>
          onChange({
            type: "semanal",
            weekday: Number(e.target.value),
            skipFirst,
          })
        }
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
      >
        {WEEKDAY_OPTIONS.map((day) => (
          <option key={day.key} value={day.value}>
            {day.label}
          </option>
        ))}
      </select>

      <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={skipFirst}
          disabled={disabled}
          onChange={(e) =>
            onChange({
              type: "semanal",
              weekday: currentWeekday,
              skipFirst: e.target.checked,
            })
          }
          className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
        />
        <span className="text-xs leading-relaxed">
          <span className="font-semibold text-gray-800 block">
            Saltar primera fecha de pago
          </span>
          <span className="text-gray-500">
            Útil si la fecha de inicio está muy cerca del día elegido (por
            ejemplo, si inicia jueves y se paga los viernes, al activar esta
            opción la cuota #1 pasará al viernes de la semana siguiente).
          </span>
        </span>
      </label>
    </div>
  );
}
