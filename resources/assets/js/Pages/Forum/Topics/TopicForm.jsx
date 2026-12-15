import React from 'react';
import { useForm } from '@inertiajs/react';
import Select from 'react-select';
import Form from '../../../components/Form';
import FormFooter from '../../../components/FormFooter';
import FormSection from '../../../components/FormSection';
import FormWrapper from '../../../components/FormWrapper';
import Button from '../../../components/inputs/ButtonV2';
import ButtonLink from '../../../components/inputs/ButtonLinkV2';
import Error from '../../../components/inputs/Error';
import Label from '../../../components/inputs/Label';
import TextInput from '../../../components/inputs/TextInput';
import RichTextInput from '../../../components/inputs/RichTextInput';
import reactSelectStyles from '../../../components/inputs/reactSelectStyles';
import useRoute from '../../../hooks/useRoute';
import ChannelName from '../ChannelName';
import TopicAttachableSelect from './TopicAttachableSelect';

const TopicForm = ({
	topicCategories = [],
	category,
	topic,
	mentionableSingers = [],
	mentionableSingersByCategory = {},
}) => {
	const { route } = useRoute();
	const { data, setData, post, put, processing, errors } = useForm({
		title: topic?.title ?? '',
		body: topic?.body ?? '',
		attachable_type: topic?.attachable?.type ?? '',
		attachable_id: topic?.attachable?.id ?? '',
		selectedCategoryId: category?.id ?? (topic ? topicCategories[0]?.id ?? '' : ''),
	});

	const submit = event => {
		event.preventDefault();

		if (topic) {
			put(route('forum.topics.update', { forum_topic: topic.id }));
			return;
		}

		post(
			route('forum.categories.topics.store', {
				forum_category: category?.id ?? data.selectedCategoryId,
			})
		);
	};

	const cancelUrl = topic
		? route('forum.topics.show', { forum_topic: topic.id })
		: category
		? route('forum.categories.topics.index', { forum_category: category.id })
		: route('forum.topics.index');
	const selectedChannel = topicCategories.find(
		topicCategory => String(topicCategory.id) === String(data.selectedCategoryId)
	);
	const selectedMentionableSingers = category
		? mentionableSingers
		: mentionableSingersByCategory[data.selectedCategoryId] ?? [];

	return (
		<FormWrapper>
			<Form onSubmit={submit}>
				<FormSection
					title="Thread Details"
					description={
						category
							? 'Share a title and message with your choir in this channel.'
							: 'Choose a channel and share a title and message with your choir.'
					}
				>
					{category ? (
						<div className="sm:col-span-6">
							<Label label="Channel" />
							<div className="mt-1 text-sm text-gray-700">
								<ChannelName name={category.title} colour={category.colour} />
							</div>
						</div>
					) : (
						<div className="sm:col-span-6">
							<Label label="Channel" forInput="channel_id" />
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
								styles={reactSelectStyles}
								isSearchable
								isClearable
								placeholder="Select a Channel..."
								required
							/>
							{(errors.forum_category || errors.selectedCategoryId) && (
								<Error>{errors.forum_category || errors.selectedCategoryId}</Error>
							)}
						</div>
					)}
					<div className="sm:col-span-6">
						<Label label="Title" forInput="title" />
						<TextInput
							name="title"
							value={data.title}
							updateFn={value => setData('title', value)}
							hasErrors={!!errors.title}
							maxLength={255}
							required
						/>
						{errors.title && <Error>{errors.title}</Error>}
					</div>
					<div className="sm:col-span-6">
						<Label label="Attach Song/Event (Optional)" forInput="attachable" />
						<TopicAttachableSelect
							defaultValue={topic?.attachable}
							updateFn={option => {
								setData('attachable_type', option?.type ?? '');
								setData('attachable_id', option?.id ?? '');
							}}
						/>
						{(errors.attachable_type || errors.attachable_id) && (
							<Error>{errors.attachable_type || errors.attachable_id}</Error>
						)}
					</div>
					<div className="sm:col-span-6">
						<Label label="Message" forInput="body" />
						<RichTextInput
							id="body"
							ariaLabel="Message"
							value={data.body}
							updateFn={value => setData('body', value)}
							mentionableSingers={selectedMentionableSingers}
							max={20000}
						/>
						{errors.body && <Error>{errors.body}</Error>}
					</div>
				</FormSection>
				<FormFooter>
					<ButtonLink href={cancelUrl}>Cancel</ButtonLink>
					<Button intent="primary" weight="solid" type="submit" className="ml-3" disabled={processing}>
						{topic ? 'Save' : 'Post thread'}
					</Button>
				</FormFooter>
			</Form>
		</FormWrapper>
	);
};

export default TopicForm;
