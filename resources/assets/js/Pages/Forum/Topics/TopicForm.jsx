import React from 'react';
import { useForm } from '@inertiajs/react';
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
import useRoute from '../../../hooks/useRoute';

const TopicForm = ({ topicCategories, category, topic }) => {
	const { route } = useRoute();
	const { data, setData, post, put, processing, errors } = useForm({
		title: topic?.title ?? '',
		body: topic?.body ?? '',
		selectedCategoryId: category?.id ?? topicCategories[0]?.id ?? '',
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

	return (
		<FormWrapper>
			<Form onSubmit={submit}>
				<FormSection
					title="Thread Details"
					description="Choose a channel and share a title and message with your choir."
				>
					{!category && topicCategories.length > 1 && (
						<div className="sm:col-span-6">
							<Label label="Channel" forInput="channel_id" />
							<select
								id="channel_id"
								name="channel_id"
								value={data.selectedCategoryId}
								onChange={event => setData('selectedCategoryId', event.target.value)}
								required
								className="mt-1 block w-full rounded-md border-gray-300 text-gray-700 focus:border-purple-500 focus:ring-purple-500 sm:text-sm"
							>
								{topicCategories.map(topicCategory => (
									<option key={topicCategory.id} value={topicCategory.id}>
										{`# ${topicCategory.title}`}
									</option>
								))}
							</select>
							{errors.forum_category && <Error>{errors.forum_category}</Error>}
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
						<Label label="Message" forInput="body" />
						<RichTextInput value={data.body} updateFn={value => setData('body', value)} max={20000} />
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
