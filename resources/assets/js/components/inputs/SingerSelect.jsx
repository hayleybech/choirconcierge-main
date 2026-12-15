import React from 'react';
import {components} from "react-select";
import AsyncSelect from 'react-select/async';
import axios from 'axios';
import Badge from "../Badge";
import Icon from '../Icon';
import useRoute from "../../hooks/useRoute";
import reactSelectStyles from './reactSelectStyles';
 
const SingerSelect = ({ defaultValue, value, updateFn, onOptionChange, multiple = false, ariaLabel, isClearable = false, prefixLabel, toolbarPill = false, className = 'mt-1', noOptionsMessage }) => {
    const { route } = useRoute();

    const load = (inputValue) => axios
        .get(route('find.singers', { q: inputValue }))
        .then(response => response.data);

    return (
        <div className={className}>
            <AsyncSelect
                cacheOptions
                defaultOptions={[]}
                loadOptions={load}
                components={{
                    SingleValue,
                    MultiValueLabel,
                    Option,
                    ...(toolbarPill
                        ? {
                              ClearIndicator: ToolbarClearIndicator,
                              DropdownIndicator: ToolbarDropdownIndicator,
                              ValueContainer: PrefixedValueContainer,
                          }
                        : {}),
                }}
                isMulti={multiple}
                {...(value !== undefined ? { value } : { defaultValue: defaultValue ?? null })}
                isClearable={isClearable}
                aria-label={ariaLabel}
                noOptionsMessage={noOptionsMessage}
                prefixLabel={prefixLabel}
                menuPosition={toolbarPill ? 'fixed' : 'absolute'}
                menuPortalTarget={toolbarPill && typeof document !== 'undefined' ? document.body : undefined}
                onChange={option => {
                    onOptionChange?.(option);
                    multiple ? updateFn((option ?? []).map(item => item.value)) : updateFn(option?.value ?? null);
                }}
                placeholder={toolbarPill ? 'Any Author' : 'Start typing...'}
                styles={toolbarPill ? toolbarSingerSelectStyles : singerSelectStyles}
            />
        </div>
    );
}

export default SingerSelect;

const SingleValue = ({ data: { name, avatarUrl }, children, ...props }) => (
    <components.SingleValue {...props}>
        <div className="flex min-w-0 items-center gap-1">
            {avatarUrl && <img className="h-5 w-5 shrink-0 rounded-full object-cover" src={avatarUrl} alt="" />}
            <span className="whitespace-nowrap text-gray-700">{name}</span>
        </div>
    </components.SingleValue>
);

const MultiValueLabel = ({ data: { name, avatarUrl }, children, ...props }) => (
    <components.MultiValueLabel {...props}>
        <div className="flex items-center">
            <img className="h-5 w-5 rounded-md inline-block" src={avatarUrl} alt={name} />
            <div className="text-gray-700 inline-block ml-2">{name}</div>
        </div>
    </components.MultiValueLabel>
);

const Option = ({ data: { name, avatarUrl, email, roles }, children, ...props}) => (
    <components.Option {...props}>
        <div className="flex items-center">
            <img className="h-10 w-10 rounded-md inline-block" src={avatarUrl} alt={name} />
            <div className="ml-4 flex flex-col">
                <div className="flex flex-row items-center">
                    <span className="text-gray-700">{name}</span>
                    <span className="ml-2 text-gray-500 text-sm">({email})</span>
                </div>
                {roles.length > 0 && (
                    <div className="space-x-1.5 space-y-1.5">
                        {roles.map(role => <Badge key={role.name}>{role.name.split(' ')[0]}</Badge>)}
                    </div>
                )}
            </div>
        </div>
    </components.Option>
);

const PrefixedValueContainer = ({ children, selectProps, ...props }) => {
    const selectedSinger = selectProps.value;
    const searchInput = React.Children.toArray(children).filter(child => !child.props?.data);
    const colorClass = selectedSinger ? 'text-purple-700' : 'text-gray-600';

    return (
        <components.ValueContainer {...props} selectProps={selectProps}>
            <span className={`mr-1 shrink-0 text-xs ${colorClass}`}>{selectProps.prefixLabel}</span>
            {selectedSinger && (
                <span
                    className={`flex min-w-0 items-center gap-0.5 truncate text-xs ${colorClass}`}
                    title={selectedSinger.name}
                >
                    {selectedSinger.avatarUrl && (
                        <img
                            className="h-4 w-4 shrink-0 rounded-full object-cover"
                            src={selectedSinger.avatarUrl}
                            alt=""
                        />
                    )}
                    <span className="max-w-[20ch] truncate">{selectedSinger.name}</span>
                </span>
            )}
            {searchInput}
        </components.ValueContainer>
    );
};

const ToolbarClearIndicator = props => {
    const hasSelection = Boolean(props.selectProps.value);

    return (
        <components.ClearIndicator {...props}>
            <Icon
                icon="times"
                type="regular"
                size="text-xs"
                className={hasSelection ? 'text-purple-600' : 'text-gray-500'}
            />
        </components.ClearIndicator>
    );
};

const ToolbarDropdownIndicator = props => {
    const hasSelection = Boolean(props.selectProps.value);

    return (
        <components.DropdownIndicator {...props}>
            <Icon
                icon="chevron-down"
                type="regular"
                size="text-xs"
                className={hasSelection ? 'text-purple-600' : 'text-gray-500'}
            />
        </components.DropdownIndicator>
    );
};

const singerSelectStyles = {
    ...reactSelectStyles,
    menu: base => ({
        ...base,
        minWidth: '250px',
    }),
};

const toolbarSingerSelectStyles = {
    ...singerSelectStyles,
    menu: base => ({
        ...base,
        width: 'max-content',
        minWidth: '320px',
        maxWidth: 'calc(100vw - 16px)',
    }),
    control: (base, state) => ({
        ...base,
        minHeight: '32px',
        height: '32px',
        backgroundColor: state.hasValue ? '#faf5ff' : '#ffffff',
        borderColor: state.isFocused ? '#a855f7' : state.hasValue ? '#e9d5ff' : '#e5e7eb',
        borderRadius: '0.25rem',
        boxShadow: 'none',
        '&:hover': {
            borderColor: state.isFocused ? '#a855f7' : state.hasValue ? '#e9d5ff' : '#e5e7eb',
        },
    }),
    valueContainer: base => ({
        ...base,
        display: 'flex',
        minWidth: 0,
        flexWrap: 'nowrap',
        padding: '0 6px',
    }),
    input: base => ({
        ...base,
        margin: 0,
        padding: 0,
        fontSize: '0.75rem',
        lineHeight: '1rem',
    }),
    placeholder: base => ({
        ...base,
        color: '#4b5563',
        fontSize: '0.75rem',
        lineHeight: '1rem',
        margin: 0,
    }),
    clearIndicator: base => ({ ...base, padding: '0 4px' }),
    dropdownIndicator: base => ({ ...base, padding: '0 4px' }),
    indicatorsContainer: base => ({ ...base, height: '32px' }),
    indicatorSeparator: base => ({ ...base, display: 'none' }),
    menuPortal: base => ({ ...base, zIndex: 50 }),
};