import { Node, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import { useContext } from 'react';
import { DraftMediaContext } from './draft-media.js';

function ImageView({ node, selected, updateAttributes }) {
  const media = useContext(DraftMediaContext).get(node.attrs.mediaId);
  const image = media?.variants.at(-1);
  const width = node.attrs.width ?? 100;
  return (
    <NodeViewWrapper as="figure" className={'editor-inline-image' + (selected ? ' is-selected' : '')} contentEditable={false}>
      {image ? <img src={image.url} width={image.width} height={image.height} alt={node.attrs.alt} loading="lazy" style={node.attrs.width == null ? undefined : { width: `${width}%`, maxWidth: '100%', marginInline: 'auto' }} /> : <span>Imagem indisponível</span>}
      {node.attrs.caption && <figcaption>{node.attrs.caption}</figcaption>}
      {image && <label className="editor-image-width">Largura da imagem: {node.attrs.alt}
        <input type="range" min="25" max="100" step="5" value={width} aria-valuetext={`${width}%`} onChange={(event) => updateAttributes({ width: Number(event.target.value) })} />
        <output>{width}%</output>
      </label>}
    </NodeViewWrapper>
  );
}

export const ImageNode = Node.create({
  name: 'image',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return { mediaId: { default: null }, alt: { default: '' }, caption: { default: '' }, width: { default: null } };
  },
  renderHTML() { return ['figure', { 'data-editor-image': '' }]; },
  addNodeView() { return ReactNodeViewRenderer(ImageView); },
});
