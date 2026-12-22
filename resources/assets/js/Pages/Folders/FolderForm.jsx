import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import FormSection from '../../components/FormSection';
import FormFooter from '../../components/FormFooter';
import Form from '../../components/Form';
import FormWrapper from '../../components/FormWrapper';
import FormTabs, { FormTabPanel } from '../../components/FormTabs';
import Button from '../../components/inputs/ButtonV2';
import ButtonLink from '../../components/inputs/ButtonLinkV2';
import Error from '../../components/inputs/Error';
import Label from '../../components/inputs/Label';
import TextInput from '../../components/inputs/TextInput';
import useRoute from '../../hooks/useRoute';
import FolderFormEditors from './FolderFormEditors';
import FolderFormViewers from './FolderFormViewers';

const FolderForm = ({ folder, ensembles = [], roles = [], voiceParts = [], singerStatuses = [] }) => {
	const { route } = useRoute();
	const requestedTab = new URLSearchParams(window.location.search).get('tab');
	const [activeTab, setActiveTab] = useState(() => {
		if (requestedTab === 'editors') {
			return 'editors';
		}

		return ['viewers', 'targeting'].includes(requestedTab) ? 'viewers' : 'details';
	});
	const tabs = [
		{ id: 'details', label: 'Details' },
		{ id: 'viewers', label: 'Viewers' },
		{ id: 'editors', label: 'Editors' },
	];
	const { data, setData, post, put, processing, errors } = useForm({
		title: folder?.title ?? '',
		ensembles: folder?.ensembles?.map(ensemble => ensemble.id) ?? [],
		viewer_users: folder?.viewer_users?.map(user => user.id) ?? [],
		viewer_roles: folder?.viewer_roles?.map(role => role.id) ?? [],
		viewer_voice_parts: folder?.viewer_voice_parts?.map(part => part.id) ?? [],
		viewer_singer_statuses: folder?.viewer_singer_statuses?.map(status => status.viewer_id) ?? [],
		editor_users: folder?.editor_users?.map(user => user.id) ?? [],
		editor_roles: folder?.editor_roles?.map(role => role.id) ?? [],
		editor_voice_parts: folder?.editor_voice_parts?.map(part => part.id) ?? [],
		editor_singer_statuses: folder?.editor_singer_statuses?.map(status => status.editor_id) ?? [],
	});
	const previewUrl = route('member-targeting.preview');

	function submit(event) {
		event.preventDefault();
		const options = {
			onError: validationErrors => {
				if (validationErrors.title) {
					setActiveTab('details');
					return;
				}

				setActiveTab(
					Object.keys(validationErrors).some(field => field.startsWith('editor_')) ? 'editors' : 'viewers'
				);
			},
		};

		if (folder) {
			put(route('folders.update', { folder }), options);
			return;
		}

		post(route('folders.store'), options);
	}

	return (
		<FormWrapper>
			<Form onSubmit={submit} noValidate>
				<FormTabs
					tabs={tabs}
					activeTab={activeTab}
					setActiveTab={setActiveTab}
					idPrefix="folder-form"
					ariaLabel="Folder form tabs"
				>
					<FormTabPanel tab="details" active={activeTab === 'details'} idPrefix="folder-form">
						<FormSection title="Details" description="Set a title for this folder.">
							<div className="sm:col-span-6">
								<Label label="Title" forInput="title" />
								<TextInput
									name="title"
									value={data.title}
									updateFn={value => setData('title', value)}
									hasErrors={!!errors.title}
									required={activeTab === 'details'}
								/>
								{errors.title && <Error>{errors.title}</Error>}
							</div>
						</FormSection>
					</FormTabPanel>

					<FormTabPanel tab="viewers" active={activeTab === 'viewers'} idPrefix="folder-form">
						<FolderFormViewers
							data={data}
							setData={setData}
							errors={errors}
							folder={folder}
							ensembles={ensembles}
							roles={roles}
							voiceParts={voiceParts}
							singerStatuses={singerStatuses}
							previewUrl={previewUrl}
						/>
					</FormTabPanel>

					<FormTabPanel tab="editors" active={activeTab === 'editors'} idPrefix="folder-form">
						<FolderFormEditors
							data={data}
							setData={setData}
							errors={errors}
							folder={folder}
							ensembles={ensembles}
							roles={roles}
							voiceParts={voiceParts}
							singerStatuses={singerStatuses}
							previewUrl={previewUrl}
						/>
					</FormTabPanel>
				</FormTabs>

				<FormFooter>
					<ButtonLink href={route('folders.index')}>Cancel</ButtonLink>
					<Button intent="primary" weight="solid" type="submit" className="ml-3" disabled={processing}>
						Save
					</Button>
				</FormFooter>
			</Form>
		</FormWrapper>
	);
};

export default FolderForm;
