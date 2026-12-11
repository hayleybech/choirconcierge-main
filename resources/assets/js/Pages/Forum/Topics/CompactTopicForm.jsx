import React from 'react';
import { useForm } from '@inertiajs/react';
import Select from 'react-select';
import Button from '../../../components/inputs/ButtonV2';
import Error from '../../../components/inputs/Error';
import Label from '../../../components/inputs/Label';
import TextInput from '../../../components/inputs/TextInput';
import RichTextInput from '../../../components/inputs/RichTextInput';
import reactSelectStyles from '../../../components/inputs/reactSelectStyles';
import useRoute from '../../../hooks/useRoute';
import ChannelName from '../ChannelName';

const compactReactSelectStyles = {
	...reactSelectStyles,
	control: base => ({
		...base,
		height: '30px',
		minHeight: '30px',
		fontSize: '12px',
	}),
	valueContainer: base => ({ ...base, padding: '0 8px' }),
	input: base => ({ ...base, margin: '0', padding: '0', fontSize: '12px' }),
	singleValue: base => ({ ...base, fontSize: '12px' }),
	placeholder: base => ({ ...base, fontSize: '12px' }),
	option: (base, state) => ({ ...reactSelectStyles.option(base, state), fontSize: '12px' }),
	dropdownIndicator: base => ({ ...base, padding: '4px' }),
	clearIndicator: base => ({ ...base, padding: '4px' }),
};

const CompactTopicForm = ({
	topicCategories = [],
	category,
	fixedAttachable,
	mentionableSingers = [],
	mentionableSingersByCategory = {},
}) => {
	const { route } = useRoute();
	const { data, setData, post, processing, errors } = useForm({
		title: '',
		body: '',
		attachable_type: fixedAttachable?.type ?? '',
		attachable_id: fixedAttachable?.id ?? '',
		selectedCategoryId: category?.id ?? '',
	});

	const submit = event => {
		event.preventDefault();
		post(
			route('forum.categories.topics.store', {
				forum_category: category?.id ?? data.selectedCategoryId,
			})
		);
	};

	const selectedChannel = topicCategories.find(
		topicCategory => String(topicCategory.id) === String(data.selectedCategoryId)
	);
	const selectedMentionableSingers = category
		? mentionableSingers
		: mentionableSingersByCategory[data.selectedCategoryId] ?? [];

	return (
		<div className="my-4 mx-6">
			<form onSubmit={submit} className="space-y-3">
				<h4 className="text-sm font-semibold">Create a Thread</h4>
				<div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_16rem]">
					<div>
						<Label label="Title" forInput="title" className="sr-only" />
						<TextInput
							name="title"
							value={data.title}
							updateFn={value => setData('title', value)}
							hasErrors={!!errors.title}
							maxLength={255}
							placeholder="Thread title"
							aria-label="Thread title"
							size="sm"
							required
						/>
						{errors.title && <Error>{errors.title}</Error>}
					</div>
					<div>
						<Label label="Channel" forInput="channel_id" className="sr-only" />
						{category ? (
							<div className="mt-1 text-sm text-gray-700">
								<ChannelName name={category.title} colour={category.colour} />
							</div>
						) : (
							<Select
								inputId="channel_id"
								name="channel_id"
								aria-label="Channel"
								options={topicCategories.map(topicCategory => ({
									value: topicCategory.id,
									label: topicCategory.title,
									colour: topicCategory.colour,
								}))}
								value={
									selectedChannel
										? {
												value: selectedChannel.id,
												label: selectedChannel.title,
												colour: selectedChannel.colour,
										  }
										: null
								}
								onChange={option => setData('selectedCategoryId', option?.value ?? '')}
								formatOptionLabel={option => <ChannelName name={option.label} colour={option.colour} />}
								styles={compactReactSelectStyles}
								isSearchable
								isClearable
								placeholder="Select a Channel..."
								required
							/>
						)}
						{(errors.forum_category || errors.selectedCategoryId) && (
							<Error>{errors.forum_category || errors.selectedCategoryId}</Error>
						)}
					</div>
				</div>
				<div>
					<RichTextInput
						id="body"
						ariaLabel="Message"
						value={data.body}
						updateFn={value => setData('body', value)}
						mentionableSingers={selectedMentionableSingers}
						max={20000}
						compact
					/>
					{errors.body && <Error>{errors.body}</Error>}
				</div>
				<div className="flex justify-end">
					<Button intent="primary" weight="solid" size="sm" type="submit" disabled={processing}>
						Post thread
					</Button>
				</div>
			</form>
		</div>
	);
};

export default CompactTopicForm;
