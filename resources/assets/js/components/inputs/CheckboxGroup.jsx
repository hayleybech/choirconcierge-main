import React from 'react';
import CheckboxWithLabel from './CheckboxWithLabel';
import classNames from '../../classNames';
import CheckboxInput from './CheckboxInput';

const CheckboxGroup = ({ name, options, value, updateFn, defaultValue, renderOption, vertical = false }) => (
	<div
		className={`mt-4 grid gap-y-2 md:gap-y-4 ${
			vertical ? 'grid-cols-1' : 'grid-cols-2 gap-x-4 md:gap-x-6 lg:grid-cols-3'
		}`}
	>
		{options.map((option, key) => {
			const isChanged =
				defaultValue !== undefined && (value ?? []).includes(option.id) !== defaultValue.includes(option.id);

			return (
				<div key={key} className="min-w-0">
					<CheckboxWithLabel
						label={renderOption ? renderOption(option, isChanged) : option.name}
						id={`${name}_${option.id}`}
						name={`${name}[]`}
						value={option.id}
						checked={(value ?? []).includes(option.id)}
						disabled={option.disabled}
						tooltip={option.tooltip}
						isChanged={renderOption ? false : isChanged}
						onChange={e =>
							updateFn(
								e.target.checked
									? addToArray(option.id, value ?? [])
									: deleteFromArray(option.id, value ?? [])
							)
						}
					/>
				</div>
			);
		})}
	</div>
);

export default CheckboxGroup;

function addToArray(item, array) {
	return [...new Set(array).add(item)];
}

function deleteFromArray(item, array) {
	let set = new Set(array);
	set.delete(item);
	return [...set];
}

export const FancyCheckboxGroup = ({ name, options, value, updateFn, onChange, vertical, disabled, size = 'md' }) => (
	<div
		className={classNames(
			'rounded-md bg-white flex',
			size === 'xs' ? 'mt-1' : 'mt-4',
			vertical ? 'flex-col' : 'flex-row'
		)}
	>
		{options.map((option, key) => {
			const checked = value.includes(option.id);
			return (
				<React.Fragment key={key}>
					<label
						htmlFor={`${name}_${option.id}`}
						className={classNames(
							'relative min-w-0 border flex cursor-pointer focus:outline-none grow items-center',
							size === 'xs' ? 'gap-2 p-2 text-xs' : 'gap-3 p-4 text-sm',
							vertical && key === 0 && 'rounded-tl-md rounded-tr-md',
							vertical && key === options.length - 1 && 'rounded-bl-md rounded-br-md',
							!vertical && key === 0 && 'rounded-tl-md rounded-bl-md',
							!vertical && key === options.length - 1 && 'rounded-tr-md rounded-br-md',
							checked ? 'bg-purple-100 border-purple-300 z-10' : 'border-gray-300'
						)}
					>
						<div className="flex items-center h-5">
							<CheckboxInput
								id={`${name}_${option.id}`}
								name={`${name}[]`}
								value={option.id}
								checked={checked}
								onChange={e => {
									if (disabled) return;

									if (onChange) {
										onChange(option.id);
										return;
									}
									updateFn(
										e.target.checked
											? addToArray(option.id, value)
											: deleteFromArray(option.id, value)
									);
								}}
								disabled={disabled}
							/>
						</div>
						<div className="flex min-w-0 flex-1 items-center justify-between gap-2">
							<div
								className={classNames(
									'min-w-0 flex-1 break-words font-medium',
									size === 'xs' ? 'text-xs' : 'text-sm',
									checked ? 'text-purple-900' : 'text-gray-900',
									disabled && 'opacity-50'
								)}
							>
								{option.name}
							</div>
							<div
								className={classNames(
									'shrink-0 text-xs',
									checked ? 'text-purple-700' : 'text-gray-500',
									disabled && 'opacity-50'
								)}
							>
								{option.description}
							</div>
						</div>
					</label>
				</React.Fragment>
			);
		})}
	</div>
);
