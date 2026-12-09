import React from 'react';
import AsyncSelect from 'react-select/async';
import axios from 'axios';
import Badge from '../../../components/Badge';
import DateTag from '../../../components/DateTag';
import reactSelectStyles from '../../../components/inputs/reactSelectStyles';
import SongStatusTag from '../../../components/SongStatusTag';
import SongStatus from '../../../SongStatus';
import useRoute from '../../../hooks/useRoute';
import TopicAttachable from './TopicAttachable';

const TopicAttachableSelect = ({ defaultValue, updateFn }) => {
	const { route } = useRoute();
	const loadAttachableOptions = inputValue => {
		const keyword = inputValue.trim();

		if (keyword === '') {
			return Promise.resolve([]);
		}

		return axios.get(route('find.forum-topic-attachables', { keyword })).then(response => response.data);
	};
	const getOptionValue = option => `${option.type}:${option.id}`;

	return (
		<div className="mt-1">
			<AsyncSelect
				aria-label="Attach Song/Event"
				cacheOptions
				defaultOptions={[]}
				loadOptions={loadAttachableOptions}
				isMulti={false}
				defaultValue={defaultValue ?? null}
				onChange={option => updateFn(option ?? null)}
				getOptionLabel={option => option.title}
				getOptionValue={getOptionValue}
				formatOptionLabel={(option, { context, selectValue }) => {
					const optionValue = getOptionValue(option);
					const isSelected =
						context === 'menu' &&
						selectValue.some(selectedOption => getOptionValue(selectedOption) === optionValue);
					const status = option.status ? new SongStatus(option.status.toLowerCase()) : null;
					const categories = option.categories ?? [];
					const hasMetadata = option.start_date || option.event_type || status || categories.length > 0;

					return (
						<div className="text-sm flex gap-2 justify-between">
							<TopicAttachable
								attachable={option}
								iconClassName={isSelected ? '!text-white' : 'text-gray-400'}
							/>
							{hasMetadata && (
								<div className="ml-5 flex flex-wrap items-center gap-2">
									{option.start_date && (
										<DateTag
											date={option.start_date}
											label=""
											className="inline-flex items-center text-xs"
											iconClassName={isSelected ? '!text-white' : ''}
										/>
									)}
									{option.event_type && <Badge>{option.event_type}</Badge>}
									{status && (
										<SongStatusTag
											status={status}
											withLabel
											labelClassName={isSelected ? '!text-white' : undefined}
										/>
									)}
									{categories.map(category => (
										<Badge key={category}>{category}</Badge>
									))}
								</div>
							)}
						</div>
					);
				}}
				styles={reactSelectStyles}
				isClearable
				placeholder="Start typing..."
			/>
		</div>
	);
};

export default TopicAttachableSelect;
