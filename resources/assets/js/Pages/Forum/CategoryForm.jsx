import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import Button from '../../components/inputs/ButtonV2';
import ButtonLink from '../../components/inputs/ButtonLinkV2';
import Form from '../../components/Form';
import FormFooter from '../../components/FormFooter';
import FormTabs, { FormTabPanel } from '../../components/FormTabs';
import FormWrapper from '../../components/FormWrapper';
import useRoute from '../../hooks/useRoute';
import ChannelFormAbout from './ChannelFormAbout';
import ChannelFormMembers from './ChannelFormMembers';

const CategoryForm = ({ category, ensembles, roles = [], voiceParts = [] }) => {
	const { route } = useRoute();
	const [activeTab, setActiveTab] = useState(() =>
		new URLSearchParams(window.location.search).get('tab') === 'members' ? 'members' : 'about'
	);
	const tabs = [
		{ id: 'about', label: 'About' },
		{ id: 'members', label: 'Members' },
	];
	const { data, setData, post, put, processing, errors } = useForm({
		title: category?.title ?? '',
		colour: category?.colour ?? 'blue',
		description: category?.description ?? '',
		ensemble_ids: category?.ensembles?.map(ensemble => ensemble.id) ?? [],
		member_singer_ids: category?.member_users?.map(singer => singer.id) ?? [],
		member_role_ids: category?.member_roles?.map(role => role.id) ?? [],
		member_voice_part_ids: category?.member_voice_parts?.map(voicePart => voicePart.id) ?? [],
		moderator_ids: category?.moderators?.map(moderator => moderator.id) ?? [],
	});
	const previewRoute = route('forum.categories.member-preview');

	const submit = event => {
		event.preventDefault();
		const options = {
			onError: validationErrors => {
				setActiveTab(
					validationErrors.title || validationErrors.colour || validationErrors.description
						? 'about'
						: 'members'
				);
			},
		};

		if (category) {
			put(route('forum.categories.update', { forum_category: category.id }), options);
			return;
		}

		post(route('forum.categories.store'), options);
	};

	return (
		<FormWrapper>
			<Form onSubmit={submit} noValidate>
				<FormTabs tabs={tabs} activeTab={activeTab} setActiveTab={setActiveTab}>
					<FormTabPanel>
						<ChannelFormAbout data={data} setData={setData} errors={errors} activeTab={activeTab} />
					</FormTabPanel>
					<FormTabPanel>
						<ChannelFormMembers
							category={category}
							data={data}
							setData={setData}
							errors={errors}
							ensembles={ensembles}
							roles={roles}
							voiceParts={voiceParts}
							previewRoute={previewRoute}
						/>
					</FormTabPanel>
				</FormTabs>
				<FormFooter>
					<ButtonLink href={route('forum.categories.index')}>Cancel</ButtonLink>
					<Button intent="primary" weight="solid" type="submit" className="ml-3" disabled={processing}>
						Save
					</Button>
				</FormFooter>
			</Form>
		</FormWrapper>
	);
};

export default CategoryForm;
