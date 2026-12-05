import React from 'react';
import AsyncSelect from 'react-select/async';
import axios from 'axios';
import reactSelectStyles from '../../../components/inputs/reactSelectStyles';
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
				getOptionValue={option => `${option.type}:${option.id}`}
				formatOptionLabel={option => <TopicAttachable attachable={option} />}
				styles={reactSelectStyles}
				isClearable
				placeholder="Start typing..."
			/>
		</div>
	);
};

export default TopicAttachableSelect;
