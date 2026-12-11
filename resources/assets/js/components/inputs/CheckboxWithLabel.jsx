import React from 'react';
import CheckboxInput from "./CheckboxInput";
import Label from "./Label";
import classNames from "../../classNames";
import Tooltip from "../Tooltip";
 
const CheckboxWithLabel = ({
    id,
    name,
    label,
    value,
    checked,
    onChange,
    className = '',
    isChanged = false,
    disabled = false,
    tooltip,
}) => (
    <div
        className={classNames(
            'relative flex items-start sm:col-span-6 gap-3',
            disabled && 'cursor-not-allowed opacity-50',
            className
        )}
    >
        <Tooltip content={tooltip} className="w-full" asChild>
            <div className="flex w-full items-start gap-3" tabIndex={disabled && tooltip ? 0 : undefined}>
                <div className="flex items-center h-5">
                    <CheckboxInput
                        id={id}
                        name={name}
                        value={value}
                        checked={checked}
                        onChange={onChange}
                        disabled={disabled}
                    />
                </div>
                <div className="text-sm">
                    <Label label={label} forInput={id} className={isChanged ? 'font-medium text-purple-700' : ''} />
                </div>
            </div>
        </Tooltip>
    </div>
);

export default CheckboxWithLabel;