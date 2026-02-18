import React, { useState } from 'react';
import { FileNode } from '../types';
import { ChevronRightIcon, ChevronDownIcon, FolderIcon, FileCodeIcon } from './Icons';

interface FileTreeProps {
  nodes: FileNode[];
  onSelectFile: (node: FileNode) => void;
  selectedPath: string | null;
}

const FileTreeNode: React.FC<{ node: FileNode; onSelectFile: (node: FileNode) => void; selectedPath: string | null; depth: number }> = ({ node, onSelectFile, selectedPath, depth }) => {
  const [isOpen, setIsOpen] = useState(false);
  const isSelected = node.path === selectedPath;

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (node.kind === 'directory') {
      setIsOpen(!isOpen);
    } else {
      onSelectFile(node);
    }
  };

  return (
    <div>
      <div
        className={`flex items-center py-1 px-2 cursor-pointer hover:bg-slate-800 transition-colors select-none ${isSelected ? 'bg-indigo-900/50 text-indigo-200 border-l-2 border-indigo-500' : 'text-slate-400'}`}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        onClick={handleToggle}
      >
        <span className="mr-1.5 opacity-70">
          {node.kind === 'directory' ? (
            isOpen ? <ChevronDownIcon className="w-3.5 h-3.5" /> : <ChevronRightIcon className="w-3.5 h-3.5" />
          ) : (
            <span className="w-3.5 h-3.5 block" />
          )}
        </span>
        
        <span className="mr-2 text-indigo-400 opacity-90">
            {node.kind === 'directory' ? <FolderIcon className="w-4 h-4" /> : <FileCodeIcon className="w-4 h-4" />}
        </span>

        <span className="truncate text-sm font-mono">{node.name}</span>
      </div>
      
      {node.kind === 'directory' && isOpen && node.children && (
        <div>
          {node.children.map((child) => (
            <FileTreeNode
              key={child.path}
              node={child}
              onSelectFile={onSelectFile}
              selectedPath={selectedPath}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const FileTree: React.FC<FileTreeProps> = ({ nodes, onSelectFile, selectedPath }) => {
  return (
    <div className="flex flex-col h-full">
      {nodes.map((node) => (
        <FileTreeNode
          key={node.path}
          node={node}
          onSelectFile={onSelectFile}
          selectedPath={selectedPath}
          depth={0}
        />
      ))}
    </div>
  );
};
