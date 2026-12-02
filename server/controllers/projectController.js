
const Project = require("../models/Project");

// CREATE PROJECT
const createProject = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Project name is required"
      });
    }

    const project = await Project.create({
      name: name.trim(),
      description:
        typeof description === "string" ? description.trim() : "",
      owner: req.user._id
    });

    return res.status(201).json({
      success: true,
      message: "Project created successfully",
      project
    });
  } catch (error) {
    console.error("Create project error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

// GET MY PROJECTS
const getProjects = async (req, res) => {
  try {
    const projects = await Project.find({
      owner: req.user._id
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      projects
    });
  } catch (error) {
    console.error("Get projects error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};


const updateProject = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (name !== undefined &&
        (typeof name !== "string" || !name.trim())) {
      return res.status(400).json({
        success: false,
        message: "Valid project name is required"
      });
    }

    if (description !== undefined &&
        typeof description !== "string") {
      return res.status(400).json({
        success: false,
        message: "Description must be a string"
      });
    }

    const updates = {};

    if (name !== undefined) {
      updates.name = name.trim();
    }

    if (description !== undefined) {
      updates.description = description.trim();
    }

    const project = await Project.findOneAndUpdate(
      {
        _id: req.params.id,
        owner: req.user._id
      },
      { $set: updates },
      {
        new: true,
        runValidators: true
      }
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Project updated successfully",
      project
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID"
      });
    }

    console.error("Update project error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

const deleteProject = async (req, res) => {
  try {
    const project = await Project.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Project deleted successfully"
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID"
      });
    }

    console.error("Delete project error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};


module.exports = {
  createProject,
  getProjects,
  updateProject,
  deleteProject
};
