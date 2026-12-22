import React from 'react';
import ColourPicker from '../../components/inputs/ColourPicker';
import Error from '../../components/inputs/Error';
import FormSection from '../../components/FormSection';
import Label from '../../components/inputs/Label';
import TextInput from '../../components/inputs/TextInput';
import TextareaInput from '../../components/inputs/TextareaInput';

const ChannelFormAbout = ({ data, setData, errors, activeTab }) => (
	<FormSection title="About" description="Set a name and description for this channel.">
		<div className="sm:col-span-6">
			<Label label="Channel name" forInput="title" />
			<TextInput
				name="title"
				value={data.title}
				updateFn={value => setData('title', value)}
				hasErrors={!!errors.title}
				maxLength={255}
				required={activeTab === 'about'}
			/>
			{errors.title && <Error>{errors.title}</Error>}
		</div>
		<div className="sm:col-span-6">
			<Label label="Colour" forInput="colour" />
			<ColourPicker value={data.colour} updateFn={value => setData('colour', value)} />
			{errors.colour && <Error>{errors.colour}</Error>}
		</div>
		<div className="sm:col-span-6">
			<Label label="Description" forInput="description" />
			<TextareaInput
				name="description"
				value={data.description}
				updateFn={value => setData('description', value)}
				hasErrors={!!errors.description}
				rows={3}
				otherProps={{ maxLength: 1000 }}
			/>
			{errors.description && <Error>{errors.description}</Error>}
		</div>
	</FormSection>
);

export default ChannelFormAbout;
